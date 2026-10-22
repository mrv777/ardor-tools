package nxt.addons;

import nxt.Nxt;
import nxt.blockchain.Block;
import nxt.blockchain.BlockchainProcessor;
import nxt.blockchain.Chain;
import nxt.blockchain.ChildChain;
import nxt.blockchain.FxtChain;
import nxt.dbschema.Db;
import nxt.util.Convert;
import nxt.util.Listener;
import nxt.util.Logger;
import org.json.simple.JSONValue;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

/**
 * Publishes a read-only, point-in-time rich-list snapshot for the explorer.
 *
 * <p>The add-on deliberately exposes no Ardor API handler and never opens the
 * H2 database file. It uses the node JVM's existing pooled connection for
 * SELECT statements only, then atomically replaces a separate JSON file.</p>
 */
public final class RichListSnapshot implements AddOn {
    private static final String FILE_PROPERTY = "nxt.richListSnapshotFile";
    private static final String LIMIT_PROPERTY = "nxt.richListSnapshotLimit";
    private static final int DEFAULT_LIMIT = 100;
    private static final int MAX_LIMIT = 1000;
    private static final long PERIOD_SECONDS = 60;
    private static final Pattern SQL_IDENTIFIER = Pattern.compile("[A-Z][A-Z0-9_]*");

    private final AtomicBoolean queued = new AtomicBoolean();
    private final Listener<Block> blockListener = block -> queueExport();
    private ScheduledExecutorService executor;
    private Path target;
    private int limit;
    private long lastPublishedBlockId;

    @Override
    public void init() {
        String configuredPath = Nxt.getStringProperty(FILE_PROPERTY, "rich-list-snapshot.json");
        target = Paths.get(configuredPath).toAbsolutePath().normalize();
        limit = Math.max(1, Math.min(MAX_LIMIT, Nxt.getIntProperty(LIMIT_PROPERTY, DEFAULT_LIMIT)));

        ThreadFactory threadFactory = runnable -> {
            Thread thread = new Thread(runnable, "rich-list-snapshot");
            thread.setDaemon(true);
            return thread;
        };
        executor = Executors.newSingleThreadScheduledExecutor(threadFactory);

        Nxt.getBlockchainProcessor().addListener(
                blockListener, BlockchainProcessor.Event.AFTER_BLOCK_ACCEPT);
        Nxt.getBlockchainProcessor().addListener(
                blockListener, BlockchainProcessor.Event.BLOCK_POPPED);

        // The periodic pass covers startup, a quiet chain after a rollback, and
        // any event that arrived while the processor was scanning.
        executor.scheduleWithFixedDelay(this::queueExport, 10, PERIOD_SECONDS, TimeUnit.SECONDS);
        Logger.logInfoMessage("Rich-list snapshot add-on initialized: %s (limit %d)", target, limit);
    }

    @Override
    public void shutdown() {
        Nxt.getBlockchainProcessor().removeListener(
                blockListener, BlockchainProcessor.Event.AFTER_BLOCK_ACCEPT);
        Nxt.getBlockchainProcessor().removeListener(
                blockListener, BlockchainProcessor.Event.BLOCK_POPPED);
        if (executor != null) {
            executor.shutdownNow();
        }
    }

    private void queueExport() {
        ScheduledExecutorService currentExecutor = executor;
        if (currentExecutor == null || currentExecutor.isShutdown() || !queued.compareAndSet(false, true)) {
            return;
        }
        currentExecutor.execute(() -> {
            queued.set(false);
            try {
                exportSnapshot();
            } catch (Exception e) {
                // Preserve the previous complete snapshot on every failure.
                Logger.logErrorMessage("Rich-list snapshot export failed; keeping previous file", e);
            }
        });
    }

    private void exportSnapshot() throws SQLException, IOException {
        if (Nxt.getBlockchainProcessor().isScanning()
                || Nxt.getBlockchainProcessor().isProcessingBlock()) {
            return;
        }

        Block startBlock = Nxt.getBlockchain().getLastBlock();
        if (startBlock == null || startBlock.getId() == lastPublishedBlockId) {
            return;
        }

        Map<String, Object> root = new LinkedHashMap<>();
        root.put("version", 1);
        root.put("height", startBlock.getHeight());
        root.put("block", startBlock.getStringId());
        root.put("generatedAt", System.currentTimeMillis());

        Map<String, Object> chainSnapshots = new LinkedHashMap<>();
        try (Connection connection = Db.getConnection()) {
            connection.setReadOnly(true);

            List<Chain> chains = new ArrayList<>();
            chains.add(FxtChain.FXT);
            Collection<ChildChain> childChains = ChildChain.getAll();
            chains.addAll(childChains);
            chains.sort(Comparator.comparingInt(Chain::getId));

            for (Chain chain : chains) {
                chainSnapshots.put(String.valueOf(chain.getId()), queryChain(connection, chain));
            }
        }
        root.put("chains", chainSnapshots);

        Block endBlock = Nxt.getBlockchain().getLastBlock();
        if (endBlock == null
                || endBlock.getId() != startBlock.getId()
                || Nxt.getBlockchainProcessor().isScanning()) {
            Logger.logDebugMessage("Discarding rich-list snapshot because the chain tip changed");
            return;
        }

        byte[] json = JSONValue.toJSONString(root).getBytes(StandardCharsets.UTF_8);
        writeAtomically(json);
        lastPublishedBlockId = startBlock.getId();
        Logger.logInfoMessage(
                "Rich-list snapshot updated at height %d (%d chains, %d bytes)",
                startBlock.getHeight(), chainSnapshots.size(), json.length);
    }

    private Map<String, Object> queryChain(Connection connection, Chain chain) throws SQLException {
        String schema = chain.getDbSchema().toUpperCase();
        String table = chain instanceof FxtChain ? "BALANCE_FXT" : "BALANCE";
        if (!SQL_IDENTIFIER.matcher(schema).matches() || !SQL_IDENTIFIER.matcher(table).matches()) {
            throw new SQLException("Unsafe chain schema/table identifier");
        }

        // Rank balances before looking up names so the join only handles the
        // requested accounts, rather than every current positive balance.
        String sql = "SELECT b.account_id, b.balance, b.height, ai.name "
                + "FROM (SELECT account_id, balance, height FROM " + schema + "." + table + " "
                + "WHERE latest = TRUE AND balance > 0 "
                + "ORDER BY balance DESC, account_id ASC LIMIT ?) b "
                + "LEFT JOIN PUBLIC.ACCOUNT_INFO ai "
                + "ON ai.account_id = b.account_id AND ai.latest = TRUE "
                + "ORDER BY b.balance DESC, b.account_id ASC";

        List<Map<String, Object>> rows = new ArrayList<>();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, limit);
            statement.setQueryTimeout(45);
            try (ResultSet result = statement.executeQuery()) {
                while (result.next()) {
                    long accountId = result.getLong("account_id");
                    long balance = result.getLong("balance");
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("account", Long.toUnsignedString(accountId));
                    row.put("accountRS", Convert.rsAccount(accountId));
                    row.put("balanceNQT", Long.toString(balance));
                    row.put("lastChangedHeight", result.getInt("height"));
                    String name = result.getString("name");
                    if (name != null && !name.isEmpty()) {
                        row.put("name", name);
                    }
                    rows.add(row);
                }
            }
        }

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("id", chain.getId());
        snapshot.put("name", chain.getName());
        snapshot.put("decimals", chain.getDecimals());
        snapshot.put("rows", rows);
        return snapshot;
    }

    private void writeAtomically(byte[] bytes) throws IOException {
        Path parent = target.getParent();
        if (parent == null) {
            throw new IOException("Snapshot path has no parent: " + target);
        }
        Files.createDirectories(parent);
        Path temporary = Files.createTempFile(parent, target.getFileName().toString(), ".tmp");
        try {
            try (FileChannel channel = FileChannel.open(
                    temporary, StandardOpenOption.WRITE, StandardOpenOption.TRUNCATE_EXISTING)) {
                ByteBuffer buffer = ByteBuffer.wrap(bytes);
                while (buffer.hasRemaining()) {
                    channel.write(buffer);
                }
                channel.force(true);
            }
            try {
                Files.move(
                        temporary,
                        target,
                        StandardCopyOption.ATOMIC_MOVE,
                        StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(temporary, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } finally {
            Files.deleteIfExists(temporary);
        }
    }
}

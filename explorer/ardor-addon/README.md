# Rich-list snapshot add-on

`RichListSnapshot` runs inside the Ardor node JVM and produces the explorer's
canonical rich list. It uses Ardor's existing JDBC pool for `SELECT` queries and
never opens or writes the H2 database file directly. The JSON output is written
to a temporary file, flushed, and atomically renamed so readers cannot observe a
partial snapshot.

Configure it in `conf/nxt.properties`:

```properties
nxt.addOns=nxt.addons.RichListSnapshot
nxt.richListSnapshotFile=/absolute/path/to/rich-list-snapshot.json
nxt.richListSnapshotLimit=100
```

Build against the matching Ardor installation and place the JAR on its add-on
classpath:

```bash
javac -cp 'classes:lib/*:addons/lib/*' -d /tmp/rich-list-addon-classes \
  /path/to/RichListSnapshot.java
jar --create --file addons/lib/rich-list-snapshot.jar \
  -C /tmp/rich-list-addon-classes .
```

Restart the Ardor node after changing the JAR or configuration. The exporter
runs after accepted blocks and at least once per minute. Query, schema, scan, or
tip-consistency failures leave the last complete snapshot untouched.

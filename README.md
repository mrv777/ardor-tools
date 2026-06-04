# ardor.tools

Open-source blockchain explorer for the [Ardor](https://www.jelurida.com/ardor)
multi-chain platform — the code behind [ardor.tools](https://ardor.tools).

This repository holds the **Next.js rebuild** of the explorer, living in
[`explorer/`](explorer/).

## Stack

Next.js 16 (App Router + RSC) · React 19 · TypeScript · Tailwind CSS v4 ·
shadcn/ui · pnpm

## Quickstart

```bash
cd explorer
pnpm install
cp .env.example .env.local   # defaults point at the live ardor.tools proxies
pnpm dev                     # http://localhost:3000
```

See [`explorer/README.md`](explorer/README.md) for the full developer guide
(architecture, environment variables, data layer, and deployment).

## License

[MIT](LICENSE) © mrv777

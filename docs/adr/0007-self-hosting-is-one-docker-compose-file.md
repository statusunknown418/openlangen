# Self-hosting is one docker-compose file

Self-hosters run everything from one `docker-compose.yml`:
- Postgres 18 (the version hosted runs), with `wal_level=logical`;
- zero-cache;
- the web app;
- our worker;
- Hatchet's `hatchet-lite` image, with its own `hatchet` database on the same Postgres server.

Self-hosters bring their own provider keys and need no outside account for jobs. There is no billing and no Polar.

`hatchet-lite` bundles Hatchet's engine, API and dashboard, and it can use Postgres as its message queue, so RabbitMQ isn't needed. Hatchet describes it as "designed for development and low-volume use-cases", which fits a small team running its own install. It must be v0.110.5 or later, the first release that fixes Hatchet crashing on Postgres 18. Hosted openlangen keeps using Hatchet Cloud until Launch.

The compose file is the last MVP milestone. The `setup` and `doctor` commands come in Beta.

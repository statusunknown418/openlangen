# Plugins are installable packages, modeled on Twenty's apps

A plugin is a manifest plus functions. The manifest lists its scopes, the Composio tools it uses, the fields it adds, its triggers (record changes, schedules, tools for Kyla) and its settings. Any install, hosted or self-hosted, can add a plugin once a workspace admin approves those scopes.

Each run acts as a `plugin` actor. `can()` limits it to the plugin's scopes, narrowed to the person's own rights when a person triggered the run. openlangen makes Composio calls for the plugin, so the plugin never sees the Composio key, which reaches every workspace.

First-party plugins run as Hatchet tasks on our own worker. Third-party code waits for a sandbox, with Cloudflare Dynamic Workers as the candidate, because code on our worker can read the worker's environment variables.

We rejected Linear-style outside apps as the plugin model because they can't add fields or use a workspace's connections. They still work through the OAuth, API keys and MCP server that the POC builds.

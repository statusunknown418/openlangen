# Attio and Twenty custom-object and relation data models

Research for openlangen's custom-object, custom-field, and record-linking decisions (parent map [#22](https://github.com/statusunknown418/openlangen/issues/22), ticket [#23](https://github.com/statusunknown418/openlangen/issues/23)). Primary sources only, fetched 2026-12-05.

## Sources

- **T-CODE**: `github.com/twentyhq/twenty` pinned at commit `9828b7fbdcf4d14c4cd2e4d795c7dcec9468392e` (2026-12-05). Raw paths under `https://github.com/twentyhq/twenty/blob/9828b7fbdcf4d14c4cd2e4d795c7dcec9468392e/<path>`.
- **T-DOCS**: Twenty official documentation (`https://docs.twenty.com/...`, Mintlify `.md` endpoints).
- **A-DOCS**: Attio official developer documentation (`https://docs.attio.com/...`, Mintlify `.md` endpoints).
- **A-OAPI**: Attio official OpenAPI 3.1.0 specification (`https://api.attio.com/openapi/api`).
- **R**: This repo (`docs/plan.md`, `docs/adr/0003-customization-is-synced-rows-changed-by-typed-actions.md`, `docs/adr/0006-plugins-are-installable-packages-modeled-on-twenty.md`, `docs/research/zero.md`).

---

## Answers (2026-12-05)

| Dimension | Twenty (`twentyhq/twenty`) | Attio (`docs.attio.com` / OpenAPI 3.1) | Implication for openlangen |
|---|---|---|---|
| **Storage model** | **Dynamic per-workspace Postgres DDL.** One Postgres schema per workspace (`workspace_<base36(workspaceId)>`) with one physical table per object; shared metadata tables (`objectMetadata`, `fieldMetadata`, `indexMetadata`) drive a runtime `WorkspaceMigrationRunner` (`CREATE TABLE`, `ALTER TABLE`, `CREATE TYPE ... AS ENUM`). | **Uniform metadata + temporal attribute-value API** (closed-source physical DB `Unverified:`). Every record's attribute values are arrays of temporal objects (`active_from`, `active_until`, `created_by_actor`, `attribute_type`); SQL access projects virtual `objects.<slug>` tables (`A-DOCS:sql/available-data`). `[INFERENCE]` Static multi-tenant storage (no per-workspace Postgres DDL). | **Twenty's physical DDL layer is a hard NO-GO on Zero** (requires static Postgres tables & explicit `ZERO_APP_PUBLICATIONS`, cannot sync dynamic schemas/tables, risks replica resets and 1,600-column exhaustion). Adopt **static-schema tables** inspired by Attio's data model + Twenty's metadata/app ownership concepts. |
| **Built-in vs. custom objects** | Unified via `applicationId` + `universalIdentifier` (`isCustom` was removed in upgrade 2.12.0). Standard objects belong to `twenty-standard`; cannot be deleted, only deactivated. Renaming writes to `overrides` JSONB while API names stay immutable. `isSystem` fields block non-system edits. | 2 default (`people`, `companies`) + 3 optional (`deals`, `users`, `workspaces`) standard objects share the exact `/v2/objects/{object}` API with custom objects. System objects cannot be deleted; `is_system_attribute` + `is_writable: false` protect enriched/system fields. | Keep `Person`, `Company`, `Deal` protected (`is_system`) inside a **single unified object/field registry** so views, Cmd+K, generic oRPC/MCP/Kyla tools, and links treat built-ins and custom objects identically; use ADR 0003 label override rows for renames. |
| **Typed relations (1:1, 1:N, M:N, self)** | Only `MANY_TO_ONE` and `ONE_TO_MANY` (`RelationType`). Always bidirectional pairs; `MANY_TO_ONE` adds a `<field>Id` UUID FK column. No native 1:1. **M:N uses explicit junction objects** (`settings.junctionTargetFieldId` hides the pivot in UI and enables edge metadata). Self-relations supported. | Unified `record-reference` attributes. Adding `relationship` creates a bidirectional pair whose cardinality is `parent.is_multiselect × related.is_multiselect` (**1:1, 1:N, N:1, M:N natively**). Bidirectional relations must target a single object; self-relations supported. No per-link edge attributes on native M:N. | Model typed relations as **metadata pairs over a static `record_links` table** (Attio's 2×2 cardinality matrix gives native 1:1, 1:N, N:1, M:N, and self-relations with zero DDL). Support Twenty's junction-object pattern organically when users need edge attributes. |
| **Polymorphic links** | **`MORPH_RELATION` N-column FK pattern.** A columnless morph head (`target`) groups N per-target `MORPH_RELATION` fields sharing a `morphId`. Creating any custom object auto-adds `target<Object>Id` FK columns + indexes to `noteTarget`, `taskTarget`, `attachment`, `timelineActivity`, and `agentChatThreadTarget` via `ALTER TABLE`. | **First-class polymorphic references.** One-way `record-reference` attributes accept multi-object or empty `allowed_object_ids` (all objects), storing `(target_object, target_record_id)`. Notes use `(parent_object, parent_record_id)`; Tasks and Activities use polymorphic `linked_records[]`. | **Use Attio's `(target_object, target_record_id)` link shape**, never Twenty's N-column morph DDL. A single static `record_links` (or `(target_object_id, target_record_id)`) layer lets Notes, Unibox, Tasks, and Workflows attach to any built-in or custom record with zero schema changes. |
| **Uniqueness & multi-value** | `IndexMetadataEntity` (`CREATE UNIQUE INDEX`) enforces uniqueness retroactively (fails if duplicates exist, including soft-deleted rows). Composite types (`EMAILS`, `PHONES`, `LINKS`) split into primary text columns (indexed for uniqueness) + `jsonb` overflow (`additionalEmails`, not unique-indexed). | `is_unique` and `is_required` apply **prospectively only** (no backfill/dedup gate on existing data). Uniform `is_multiselect` across types (including unique multiselect `email_addresses`/`domains`); `PATCH` appends vs. `PUT` overwrites. | Enforce uniqueness via **static Postgres unique indexes** (scoped to `workspace_id` and active/non-deleted rows) so `packages/core` guarantees integrity atomically—even across multi-value fields like emails/domains if extracted to an indexed table. Decide prospective vs. strict backfill in #27. |
| **Schema evolution & undo** | Rename custom field → `ALTER TABLE RENAME COLUMN`; deactivate (`isActive=false`) is reversible; delete → irreversible `DROP TABLE/COLUMN CASCADE` (permanently consumes Postgres's 1,600-column budget). Retype forbidden. No DDL undo. | UI rename never mutates `api_slug`. **No `DELETE` attribute endpoint**—attributes are soft-archived (`is_archived: true`) and restorable. Custom object `DELETE` is permanent. Retype and `is_multiselect` changes forbidden (`PATCH` omits both). | Because openlangen's metadata is **synced Postgres rows (ADR 0003)** rather than DDL, soft-archiving objects/fields/links (`archived_at`/`deleted_at`) gives **instant undo, audit rows, and Kyla change requests** for every schema edit. Keep `type` immutable after creation and decouple display labels from API slugs. |
| **Beta 6 plugins (ADR 0006)** | Standard objects, user custom objects, and third-party apps all share `SyncableEntity` (`applicationId` + deterministic `universalIdentifier` + workspace `overrides` preserved across upgrades). | Apps call REST `/v2/objects` and `/v2/.../attributes` with `object_configuration:read-write` scope (`A-OAPI`); no declarative ownership/override layer in REST schema. | Adopt **Twenty's `source_plugin_id` / `universal_key` + `overrides` ownership model** on static metadata rows so Beta 6 plugins can register objects/fields cleanly without losing workspace admins' label/option customizations on upgrade. |

---

## 1. Twenty's data model and storage architecture

### 1.1 Two-layer Postgres storage: shared metadata + per-workspace DDL schemas

Twenty splits its Postgres database into a shared core metadata layer and **one dedicated Postgres schema per workspace**:

- **Per-workspace schema creation.** `WorkspaceManagerService.init()` creates a dedicated Postgres schema via `WorkspaceSchemaService.createWorkspaceDBSchema(workspaceId)` (`T-CODE:packages/twenty-server/src/engine/workspace-manager/workspace-manager.service.ts` L44–53; `workspace-datasource/workspace-schema.service.ts` L33–45). The schema name is `workspace_${uuidToBase36(workspaceId)}` (`workspace-datasource/utils/get-workspace-schema-name.util.ts` L3–5).
- **Shared metadata tables.** In the core schema, TypeORM entities describe every workspace's schema:
  - `ObjectMetadataEntity` (`@Entity('objectMetadata')`, unique `(nameSingular, workspaceId)` and `(namePlural, workspaceId)`): `id`, `workspaceId`, `applicationId`, `universalIdentifier`, `nameSingular`, `namePlural`, `labelSingular`, `labelPlural`, `overrides`, `isActive`, `isSystem`, `isUIEditable`, `isUICreatable`, `writability`, `readability`, `sharingReach`, `isAuditLogged`, `isSearchable`, `duplicateCriteria`, `labelIdentifierFieldMetadataId`, `isLabelSyncedWithName` (`T-CODE:packages/twenty-server/src/engine/metadata-modules/object-metadata/object-metadata.entity.ts` L50–260).
  - `FieldMetadataEntity` (`@Entity('fieldMetadata')`, unique `(name, objectMetadataId, workspaceId)`): `type`, `name`, `label`, `defaultValue`, `overrides`, `options`, `settings`, `formula`, `isActive`, `isSystem`, `isSystemSideEffect`, `isUIEditable`, `writability`, `isNullable`, `isLabelSyncedWithName`, `isAuditLogged`, `relationTargetFieldMetadataId`, `relationTargetObjectMetadataId`, `morphId` (`T-CODE:packages/twenty-server/src/engine/metadata-modules/field-metadata/field-metadata.entity.ts` L55–265).
  - `IndexMetadataEntity` (`@Entity('indexMetadata')`): `name`, `objectMetadataId`, `isUnique`, `indexWhereClause`, `indexType` (`BTREE` etc.), `isSystemSideEffect`, plus child `IndexFieldMetadataEntity` rows (`T-CODE:packages/twenty-server/src/engine/metadata-modules/index-metadata/index-metadata.entity.ts` L25–90).
- **Runtime DDL execution.** Every metadata change runs through `WorkspaceMigrationRunner` action handlers that update the metadata table (`executeForMetadata`) and then execute live Postgres DDL (`executeForWorkspaceSchema`) on the workspace's schema:
  - Creating an object creates Postgres `ENUM` types and runs `CREATE TABLE` with every field's columns (`CreateObjectActionHandlerService`, `T-CODE:.../action-handlers/object/services/create-object-action-handler.service.ts` L131–214). Every custom object automatically receives 7 reserved system fields (`id`, `createdAt`, `createdBy`, `deletedAt`, `position`, `updatedAt`, `updatedBy`) plus a `searchVector` `tsvector` stored generated column (`build-reserved-system-flat-field-metadatas-for-custom-object.util.ts` L18–92; `generate-column-definitions.util.ts` L103–115).
  - Creating a field runs `CREATE TYPE` (for enum fields), `ALTER TABLE ... ADD COLUMN`, and for `MANY_TO_ONE` relations `ADD CONSTRAINT FOREIGN KEY` (`CreateFieldActionHandlerService`, `T-CODE:.../action-handlers/field/services/create-field-action-handler.service.ts` L224–276).
  - Renaming a field runs `ALTER TABLE ... RENAME COLUMN` and `ALTER TYPE ... RENAME` (`UpdateFieldActionHandlerService`, `T-CODE:.../action-handlers/field/services/update-field-action-handler.service.ts`).
  - Deleting a field or object runs `ALTER TABLE ... DROP COLUMN ... CASCADE` or `DROP TABLE ... CASCADE` and drops associated Postgres enum types (`DeleteFieldActionHandlerService`, `DeleteObjectActionHandlerService`).
- **Operational consequences documented by Twenty itself:**
  - **1,600-column lifetime ceiling per object:** Twenty's Data Model FAQ states: *"The maximum number of fields a single object can have is 1600 fields as per Postgres limits, including both existing and deleted fields. Be aware that Twenty won't fix your workspace if the limit of 1600 fields is reached"* (`T-DOCS:user-guide/data-model/how-tos/data-model-faq.md`). Because Postgres `DROP COLUMN` only marks `pg_attribute.attisdropped = true` without freeing attribute slots, creating and deleting fields permanently consumes the limit.
  - **Hot-upgrade DDL lock:** `WorkspaceSchemaService.assertDDLNotLocked()` rejects workspace schema DDL whenever `WORKSPACE_SCHEMA_DDL_LOCKED` is set during rolling upgrades (`workspace-schema.service.ts` L21–31).

### 1.2 Field types and composite column flattening

`FieldMetadataType` defines 25 types (`T-CODE:packages/twenty-shared/src/types/FieldMetadataType.ts` L1–27): `ACTOR`, `ADDRESS`, `ARRAY`, `BOOLEAN`, `CURRENCY`, `DATE`, `DATE_TIME`, `EMAILS`, `FILES`, `FULL_NAME`, `LINKS`, `MORPH_RELATION`, `MULTI_SELECT`, `NUMBER`, `NUMERIC`, `PHONES`, `POSITION`, `RATING`, `RAW_JSON`, `RELATION`, `RICH_TEXT`, `SELECT`, `TEXT`, `TS_VECTOR`, `UUID`.

Scalar types map directly to native Postgres column types (`text`, `uuid`, `numeric`, `float`, `boolean`, `timestamptz`, `date`, per-column Postgres `enum`, `jsonb`, `tsvector`, and Postgres arrays for `ARRAY`/`MULTI_SELECT`) (`field-metadata-type-to-column-type.util.ts` L10–46; `generate-column-definitions.util.ts` L152–173).

Ten structured **composite types** (`ACTOR`, `ADDRESS`, `CURRENCY`, `EMAILS`, `FULL_NAME`, `LINKS`, `PHONES`, `RICH_TEXT`, etc., in `packages/twenty-shared/src/types/composite-types/`) flatten into **multiple physical columns** on the object's table (`generateCompositeColumnDefinition`, `generate-column-definitions.util.ts` L33–95):
- `EMAILS` → `<field>PrimaryEmail` (`text`, `isIncludedInUniqueConstraint: true`) + `<field>AdditionalEmails` (`jsonb` array of strings) (`emails.composite-type.ts` L4–22).
- `PHONES` → `<field>PrimaryPhoneNumber`, `PrimaryPhoneCountryCode`, `PrimaryPhoneCallingCode` (`text`, all `isIncludedInUniqueConstraint: true`) + `<field>AdditionalPhones` (`jsonb`) (`phones.composite-type.ts` L5–35).
- `LINKS` → `<field>PrimaryLinkLabel` (`text`), `<field>PrimaryLinkUrl` (`text`, `isIncludedInUniqueConstraint: true`) + `<field>SecondaryLinks` (`jsonb`) (`links.composite-type.ts` L4–26).
- `CURRENCY` → `<field>AmountMicros` (`numeric`) + `<field>CurrencyCode` (`text`) (`currency.composite-type.ts` L4–20).

Because a single composite field spawns 2–7 physical columns, each one consumes multiple slots of Postgres's 1,600-column limit.

### 1.3 Built-in vs. custom objects and label overrides

- **Unified application ownership (no `isCustom` flag).** Twenty removed the legacy `isCustom` boolean from `ObjectMetadataEntity`, `FieldMetadataEntity`, and `IndexMetadataEntity` in upgrades `2.12.0` and `2.54` (`object-metadata.entity.ts` L125–130; `field-metadata.entity.ts` L147–152; `index-metadata.entity.ts` L64–70). Instead, every metadata row extends `SyncableEntity` with an `applicationId` and a deterministic `universalIdentifier`:
  - Built-in objects (`People`, `Companies`, `Opportunities`, `Notes`, `Tasks`, etc.) are installed by the `twenty-standard` application (`WorkspaceManagerService.init()` L63–72).
  - User-created objects/fields belong to the workspace's `workspaceCustomFlatApplication` (L80–85).
  - Third-party apps extend standard objects via `defineField({ objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier, ... })` (`T-DOCS:developers/extend/apps/data/extending-objects.md`).
- **Protection & non-destructive label overrides.** Standard objects and standard fields cannot be deleted, only deactivated (`isActive = false`), and their API names stay fixed (`T-DOCS:user-guide/data-model/how-tos/data-model-faq.md`). `FlatFieldMetadataValidatorService` enforces that non-system updates on `isSystem` fields may only touch `universalSettings` or `isActive` (`flat-field-metadata-validator.service.ts` L91–107). Workspace customizations to standard/app object or field labels, descriptions, icons, colors, active state, and translations are stored in the **`overrides` JSONB column** (`ObjectMetadataOverrides`, `FieldMetadataOverrides`), which survives app/standard upgrades without running DDL (`object-metadata-overrides.type.ts` L3–20; `field-metadata-overrides.type.ts` L3–16).

### 1.4 Relations, junction M:N, and `MORPH_RELATION` polymorphism

- **Bidirectional `MANY_TO_ONE` / `ONE_TO_MANY` only.** `RelationType` has exactly two members: `MANY_TO_ONE` and `ONE_TO_MANY` (`T-CODE:packages/twenty-shared/src/types/RelationType.ts` L1–4). There is **no native `ONE_TO_ONE` relation type** (`Unverified:` whether users emulate 1:1 by manually adding a unique index on the join column; docs make no mention of 1:1). Every relation requires **two cross-referenced `FieldMetadataEntity` rows** (`relationTargetObjectMetadataId`, `relationTargetFieldMetadataId`):
  - The `MANY_TO_ONE` side generates a physical nullable UUID column `<fieldName>Id` (`computeMorphOrRelationFieldJoinColumnName`) and a Postgres `FOREIGN KEY` constraint with `RelationOnDeleteAction` (`CASCADE`, `RESTRICT`, `SET_NULL`, `NO_ACTION`) (`generate-column-definitions.util.ts` L117–139; `create-field-action-handler.service.ts` L260–275; `RelationOnDeleteAction.ts` L1–6).
  - The `ONE_TO_MANY` side creates no column.
- **Self-relations.** Supported (e.g., `Companies → Companies` for parent/child hierarchies), though docs advise avoiding circular chains (`T-DOCS:user-guide/data-model/how-tos/data-model-faq.md`).
- **Many-to-Many via explicit junction objects.** Twenty does not have a native M:N field type. Users create an intermediate custom object (optionally toggling "Skip creating a Name field"), add two `ONE_TO_MANY`/`MANY_TO_ONE` relation pairs from both sides to the junction, and set `settings.junctionTargetFieldId` (UI toggle: *"This is a relation to a Junction Object"*) on each `ONE_TO_MANY` field (`FieldMetadataSettings.ts` L52–59; `T-DOCS:user-guide/data-model/how-tos/create-many-to-many-relations.md`). Twenty then renders the far-side records directly and fans out timeline activities through the junction (`T-DOCS:developers/extend/apps/data/relations.md`). Advantage: edge properties (e.g., Role, Start Date) live directly on the junction object. Limitations documented by Twenty: no direct CSV import/export of M:N relations and limited filtering options.
- **Polymorphic links (`MORPH_RELATION` = morph head + N physical FK columns).** Twenty's polymorphic attachment model (used by `noteTarget`, `taskTarget`, `attachment`, `timelineActivity`, `calendarEventTarget`, `messageThreadTarget`, `agentChatThreadTarget`, and user-defined multi-object relations) works as follows:
  1. The source object defines a **morph relation head** field (`target`, `type: MORPH_RELATION`, `morphId` required by Postgres `CHECK` constraint `CHK_FIELD_METADATA_MORPH_RELATION_REQUIRES_MORPH_ID` in `field-metadata.entity.ts` L59–62). The head creates **zero physical columns** (`if (isMorphRelationHead(flatFieldMetadata)) return []` in `generate-column-definitions.util.ts` L182–184; `create-field-action-handler.service.ts` L224–226).
  2. For **each target object**, Twenty creates a concrete `MORPH_RELATION` field sharing the same `morphId` (e.g., `targetPerson`, `targetCompany`, `targetOpportunity` on `noteTarget`), each adding its own physical nullable UUID FK column (`targetPersonId`, `targetCompanyId`, `targetOpportunityId`) with `ON DELETE CASCADE` (`compute-note-target-standard-flat-field-metadata.util.ts` L195–292).
  3. Whenever a **new custom object** is created, `buildSystemRelationFlatFieldMetadatasForObject()` automatically generates `isSystemSideEffect: true` morph relation pairs + indexes (`target<CustomObject>Id`) on `timelineActivity`, `attachment`, `noteTarget`, `taskTarget`, and `agentChatThreadTarget`, executing `ALTER TABLE ADD COLUMN` + `ADD CONSTRAINT FOREIGN KEY` + `CREATE INDEX` on every one of those tables (`build-system-relation-flat-field-metadatas-for-object.util.ts` L37–156).
  4. Consequence: Postgres enforces native FK integrity and a single Note can attach to a Person, Company, and Custom Object simultaneously, **but** every custom object created (and deleted) alters and consumes column slots on 5+ system tables. Twenty also notes that multi-object morph relations are not yet supported in CSV import (`T-DOCS:user-guide/data-model/capabilities/relation-fields.md`).

### 1.5 Uniqueness, validation, and schema evolution

- **Uniqueness.** `FieldMetadataEntity.isUnique` is **not persisted**; it is derived at cache build time from a backing single-field unique `IndexMetadataEntity` (`field-metadata.entity.ts` L197–198; `find-unique-field-backing-flat-index-metadata.util.ts` L7–26). Uniqueness is enforced via Postgres `CREATE UNIQUE INDEX` (`createIndexInWorkspaceSchema`, `index-action-handler.utils.ts` L129–162). For composite fields (`EMAILS`, `PHONES`, `LINKS`), uniqueness indexes **only** properties flagged `isIncludedInUniqueConstraint: true` (e.g., `primaryEmail` — **not** `additionalEmails`) (`index-action-handler.utils.ts` L99–106; `emails.composite-type.ts` L11–18). Enabling uniqueness fails if existing duplicates exist, *"including deleted records"* (`T-DOCS:user-guide/data-model/capabilities/fields.md`). Multi-column custom indexes are exposed under `Settings → Data Model → Manage indexes`.
- **Required fields.** Twenty has no `isRequired` toggle on fields; requiredness is handled via Validation Rules on the Organization plan (`T-DOCS:user-guide/data-model/how-tos/data-model-faq.md`).
- **Rename, deactivate, delete, retype, undo:**
  - **Retype:** Forbidden after creation; users must add a new field, migrate data, and deactivate the old one (`data-model-faq.md`).
  - **Deactivate vs. delete:** Deactivating (`isActive = false`) hides the object/field in the UI while preserving data, relations, and API access (reversible). Deleting runs `DROP TABLE/COLUMN CASCADE` (irreversible, permanently consumes a PG column slot).
  - **Undo:** No schema-level undo for deleted objects/fields/relations.

---

## 2. Attio's data model and storage architecture

### 2.1 Core model and temporal attribute-value representation

Attio is closed-source (`Unverified:` exact underlying database engine, physical table layout, and indexing internals). However, its primary REST API, OpenAPI 3.1.0 specification (`A-OAPI`), and read-only SQL interface (`A-DOCS:sql/available-data.md`) specify its data model in exact detail:

- **Four structural layers:**
  1. **Objects & Records:** Objects are workspace-scoped entity types identified by composite `(workspace_id, object_id)` plus a unique `api_slug`. Records are instances identified by `(workspace_id, object_id, record_id)` (`A-DOCS:docs/objects-and-lists.md`, `docs/slugs-and-ids.md`).
  2. **Attributes & Values:** Attributes sit on objects, lists, or activities, identified by `(workspace_id, object_id, attribute_id)` and `api_slug`, with metadata properties: `title`, `description`, `type`, `is_system_attribute`, `is_writable`, `is_required`, `is_unique`, `is_multiselect`, `is_default_value_enabled`, `default_value`, `is_archived`, `relationship`, and `config` (`A-OAPI:components.schemas.attribute`).
  3. **Lists & Entries:** A List wraps a single parent object type to model a business process (e.g., a hiring pipeline) with list-specific attributes. Each Entry references a single `parent_record` (multiple entries per parent record are allowed) (`A-DOCS:docs/objects-and-lists.md`, `rest-api/endpoint-reference/entries/create-an-entry-add-record-to-list.md`).
  4. **Activities & Activity Records:** Event types that extend a fixed inheritance hierarchy (`activities` → `interactions` → `calls` / `emails`), where the root `activities` schema supplies `title`, `timestamp`, and a multiselect polymorphic `linked_records` attribute (`A-DOCS:docs/activities.md`).
- **Temporal attribute values.** Every attribute on a record returns an **array of versioned value objects**—even for single-value attributes—each carrying:
  - `active_from` (timestamp when written),
  - `active_until` (`null` while current; timestamp once superseded),
  - `created_by_actor` (`{ type, id }`),
  - `attribute_type`, plus type-specific properties (`A-DOCS:rest-api/attribute-types/attribute-types.md`).
  - Historic values can be queried (`GET /v2/objects/{object}/records/{record_id}/attributes/{attribute}/values?show_historic=true`) and bulk-replaced for migrations (`PUT .../values`) (`A-DOCS:rest-api/endpoint-reference/records/list-record-attribute-values.md`, `write-record-attribute-values.md`).
- **Virtual SQL projection.** Attio exposes read-only SQL (Ultra plan) across three schemas (`objects.<slug>`, `lists.<slug>`, `activities.<slug>`) plus `information_schema` and Postgres-compatible `pg_catalog`, explicitly noting that *"Historic (point-in-time) values, email messages and calendar events aren't exposed as tables yet"* (`A-DOCS:sql/available-data.md`).
- `[INFERENCE]` Combining temporal per-value intervals (`active_from`/`active_until`), uniform multi-value arrays, prospective-only `is_unique`/`is_required` toggles, archive-only attribute lifecycle (no `DELETE` attribute endpoint), and a virtualized SQL projection strongly indicates a **static multi-tenant record + attribute-value storage architecture** (EAV / typed value tables / hybrid document-index store) rather than per-workspace Postgres DDL. (`Unverified:` exact physical schema inside Attio.)

### 2.2 Built-in vs. custom objects and attribute types

- **Standard objects:** Every workspace ships `people` and `companies` enabled by default, plus optional `deals`, `users`, and `workspaces` that admins can activate (`A-DOCS:docs/standard-objects/standard-objects.md`, `standard-objects-deals.md`). Every object (standard or custom) automatically gets three read-only system attributes: `record_id`, `created_at`, and `created_by`.
- **Uniform API & protection:** Standard and custom objects use the exact same `/v2/objects/{object}/records` and `/v2/objects/{object}/attributes` endpoints. `DELETE /v2/objects/{object}` deletes custom objects and all their records, while rejecting system objects (`A-DOCS:rest-api/endpoint-reference/objects/delete-an-object.md`). System attributes carry `is_system_attribute: true`; enriched/computed attributes carry `is_writable: false` (`A-OAPI:components.schemas.attribute`).
- **17 attribute types:** `actor-reference`, `checkbox`, `currency`, `date`, `domain`, `email-address`, `interaction`, `location`, `personal-name`, `number`, `phone-number`, `rating`, `record-reference`, `select`, `status`, `text`, `timestamp` (`A-DOCS:rest-api/attribute-types/attribute-types.md`).
  - Note: Users cannot create custom `email-address` or `domain` attributes (`A-DOCS:attribute-types-email-address.md`, `attribute-types-domain.md`; `A-OAPI` `POST /attributes` accepts 15 types, excluding `interaction` and `personal-name`, while `email-address`/`domain` are further restricted by the product docs to standard objects). Both `email-address` and `domain` parse and expose normalized sub-properties (`email_address`, `email_domain`, `email_root_domain`, `domain`, `root_domain`) for exact and substring filtering.

### 2.3 Arbitrary record linking and polymorphism

Attio unifies **all** record-to-record links under the `record-reference` attribute type (`A-DOCS:rest-api/attribute-types/attribute-types-record-reference.md`; `A-OAPI:post /v2/{target}/{identifier}/attributes`):

1. **One-way polymorphic links (`relationship: null`).**
   - `config.record_reference.allowed_object_ids` is a list of allowed object UUIDs. The OpenAPI schema explicitly states: *"Leave empty to allow records from all object types."* (`A-OAPI:components.schemas.attribute`).
   - Each stored value is `{ target_object, target_record_id }` alongside the standard temporal metadata. Adding a new custom object requires **zero** schema changes to existing polymorphic reference attributes.
2. **Bidirectional relationships (1:1, 1:N, N:1, M:N natively).**
   - Passing `relationship: { object, title, api_slug, is_multiselect }` when creating a `record-reference` attribute creates **two entangled attributes**, one on each object, referencing each other via `relationship.id` (`A-OAPI:post /v2/{target}/{identifier}/attributes`).
   - Cardinality is determined purely by the two `is_multiselect` booleans (quoted verbatim from `A-OAPI`):
     - `parent: false` + `related: false` = **one-to-one (1:1)**
     - `parent: true` + `related: false` = **many-to-one (N:1)**
     - `parent: false` + `related: true` = **one-to-many (1:N)**
     - `parent: true` + `related: true` = **many-to-many (M:N)**
   - Updating either side automatically updates the inverse attribute (`attribute-types-record-reference.md`).
   - **Single-target restriction on bidirectional pairs:** `A-OAPI` specifies: *"If `relationship` is also provided, `config.record_reference.allowed_objects` must contain only the relationship object."* Thus, bidirectional relationships connect exactly one pair of objects (or an object to itself), while multi-object / any-object links are one-way `record-reference` attributes.
   - **No edge properties on native M:N:** Relationship attributes link records directly without an intermediate junction record; per-link metadata requires modeling a custom object or List (`[INFERENCE]` from `A-OAPI` value schema containing only `target_object` and `target_record_id`).
3. **Self-relations & recursive drill-down queries.**
   - Self-referencing attributes (e.g., `people.manager → people`) are first-class, and `/v2/objects/{object}/records/query` supports arbitrary multi-hop `path` filters and sorts across relationships (`[["people", "manager"], ["people", "manager"]]` or `[["companies", "team"], ["people", "name"]]`) (`attribute-types-record-reference.md`, `filtering-and-sorting.md`).
   - Writes support matching/creating linked records inline via `target_record_reference` (`if_unmatched: "error" | "create" | "ignore"`, `if_multiple_matches: "error" | "match_all"`, capped at 50 linked matches and 10 created records per request, non-atomic so retries are idempotent) (`A-DOCS:rest-api/guides/linking-referenced-records.md`).
4. **Polymorphic Notes, Tasks, Comments, and Activities:**
   - **Notes:** Dedicated resource attached to a single polymorphic parent via `(parent_object, parent_record_id)`, immutable after creation (`A-DOCS:rest-api/endpoint-reference/notes/create-a-note.md`, `update-a-note.md`).
   - **Tasks:** Dedicated resource with a polymorphic `linked_records` array of `{ target_object, target_record_id }` covering standard and custom objects (`A-DOCS:rest-api/endpoint-reference/tasks/create-a-task.md`).
   - **Activities:** Polymorphic multiselect `linked_records` attribute inherited by all activities from the root `activities` schema, surfacing the activity on every linked record's timeline (`A-DOCS:docs/activities.md`).

### 2.4 Uniqueness, multi-value attributes, and safe schema evolution

- **Prospective uniqueness and requiredness.** `A-OAPI` explicitly documents for both `POST` and `PATCH` on attributes:
  - `is_unique`: *"Uniqueness restrictions are only applied to new data and do not apply retroactively to previously created data."*
  - `is_required`: *"This value does not affect existing data and you do not need to backfill `null` values if changing `is_required` from `false` to `true`."*
  - Uniqueness works natively on multiselect attributes (e.g., `people.email_addresses` and `companies.domains` are both `is_unique: true` and `is_multiselect: true`, allowing record upserts/assertions by any email or domain value) (`A-DOCS:standard-objects-people.md`, `records/upsert-a-record.md`).
- **Uniform multi-value writes.** Because every attribute value is an array, single vs. multi-value share one read format. On writes, Attio separates `PATCH /v2/objects/{object}/records/{record_id}` (**append/prepend** new multiselect values without removing existing ones) from `PUT /v2/objects/{object}/records/{record_id}` (**overwrite/replace** multiselect values) (`A-DOCS:llms.txt` L232–234).
- **Safe schema evolution:**
  - **Decoupled slugs and display names:** UI renames update `title` / `singular_noun` / `plural_noun` and **do not** modify `api_slug`. System slugs are consistent across workspaces; non-system slugs are mutable via `PATCH` (`A-DOCS:docs/slugs-and-ids.md`, `A-OAPI`).
  - **Archive-only attributes (no `DELETE` endpoint):** `A-OAPI` defines only `GET` and `PATCH` on `/v2/{target}/{identifier}/attributes/{attribute}` — there is **no `DELETE` method for attributes**! Attributes are soft-archived via `is_archived: true` and restored via `is_archived: false`, preserving data (`A-DOCS:docs/archiving-vs-deleting.md`).
  - **Immutable type & cardinality:** `PATCH /v2/{target}/{identifier}/attributes/{attribute}` has `additionalProperties: false` and omits `type`, `is_multiselect`, and `relationship` — none can be changed after creation (`A-OAPI`).
  - **Permanent object/record deletes:** `DELETE /v2/objects/{object}` (custom objects only) and `DELETE .../records/{record_id}` are permanent without restoration (`A-DOCS:docs/archiving-vs-deleting.md`, `delete-an-object.md`).

---

## 3. Side-by-side comparison

| Capability | Twenty (`twentyhq/twenty` @ `9828b7fb`) | Attio (`docs.attio.com` + OpenAPI 3.1) |
|---|---|---|
| **Physical storage** | Per-workspace Postgres schema (`workspace_<base36>`) + 1 table/object via runtime DDL | Closed-source (`Unverified:`); API exposes uniform temporal attribute-value store + virtual SQL projection `[INFERENCE]` |
| **Max fields / object** | Hard 1,600-column Postgres lifetime cap (including deleted columns & composite sub-columns) | No Postgres column cap exposed; `Unverified:` whether an application quota exists |
| **Built-in vs. custom** | Same `objectMetadata`/`fieldMetadata` tables; distinguished by `applicationId` (`twenty-standard` vs. custom/app); `overrides` JSONB for label renames | Same `/v2/objects/{object}` API; `is_system_attribute` + `is_writable: false`; system objects non-deletable |
| **1:1 relation** | Not natively supported in `RelationType` (`Unverified:` manual unique index workaround) | Native: bidirectional `record-reference` with `is_multiselect: false` on both sides |
| **1:N / N:1 relation** | Native bidirectional pair; `MANY_TO_ONE` owns `<field>Id` UUID FK column | Native bidirectional pair (`false × true` / `true × false`) |
| **M:N relation** | Explicit junction object + `junctionTargetFieldId` UI/timeline pass-through (supports edge fields) | Native bidirectional pair (`true × true`); no edge properties on the link itself |
| **Self-relation** | Supported | Supported (with recursive `path` filter/sort support) |
| **Polymorphic links** | `MORPH_RELATION` head + N physical FK columns (`target<Obj>Id`); adding a custom object runs `ALTER TABLE` on 5+ system tables | One-way `record-reference` with multi/empty `allowed_object_ids`; Notes (`parent_object`, `parent_record_id`), Tasks & Activities (`linked_records[]`) |
| **Multi-value fields** | Primary column(s) + `jsonb` overflow (`EMAILS`, `PHONES`, `LINKS`), or PG arrays (`ARRAY`, `MULTI_SELECT`) | Uniform `is_multiselect: true` array of typed value objects (`PATCH` append vs. `PUT` overwrite) |
| **Uniqueness** | Postgres `CREATE UNIQUE INDEX` (retroactive; fails on existing/deleted dupes; primary sub-field only on composites) | `is_unique: true` (prospective only; works across all values of multiselect attributes like `email_addresses`/`domains`) |
| **Field retype** | Forbidden | Forbidden (`PATCH` schema excludes `type`, `is_multiselect`, `relationship`) |
| **Delete vs. archive** | Deactivate (`isActive=false`, reversible) or hard `DROP TABLE/COLUMN CASCADE` (irreversible) | Attributes: archive-only (`is_archived`, reversible, no `DELETE` API). Custom objects: hard `DELETE` (irreversible) |
| **Value history / audit** | Separate `timelineActivity` / audit logging (`isAuditLogged`) | Built-in per-value temporal intervals (`active_from`, `active_until`, `created_by_actor`) |
| **Plugin / app extensibility** | Declarative `defineObject`/`defineField` with `applicationId` + deterministic `universalIdentifier` + upgrade-safe `overrides` | Imperative REST `/v2/objects` & `/v2/.../attributes` calls with `object_configuration:read-write` scope |

---

## 4. Concrete trade-offs against openlangen's constraints

### 4.1 Single Postgres 18 DB synced by Zero (`ZERO_APP_PUBLICATIONS`)

From `R:docs/research/zero.md` (§3–§4) and `R:docs/plan.md`:
- Zero requires a **static, compile-time TypeScript schema** (`drizzle-zero`) and an explicit `CREATE PUBLICATION zero_data FOR TABLE ...` (PlanetScale's `postgres` role is `NOSUPERUSER`, so `FOR TABLES IN SCHEMA` / `FOR ALL TABLES` cannot be used, and Zero cannot dynamically attach per-workspace Postgres schemas).
- Changing publication names forces a full replica resync; DDL on published tables without event triggers triggers full replica resets (`AutoResetSignal`), and even with event triggers requires backfilling newly published columns/tables.
- **Verdict on Twenty's physical DDL model: incompatible (hard NO-GO).** Running `CREATE SCHEMA` / `CREATE TABLE` / `ALTER TABLE` per workspace or per custom object/field breaks Zero's static schema and publication contract, multiplies Postgres catalog bloat on a single PlanetScale PS-5/primary node, and runs into Postgres's 1,600-column ceiling (especially on morph tables).
- **Verdict on static-schema models (Attio-style EAV vs. JSONB vs. Hybrid):** All three keep a **100% static Postgres schema and static `ZERO_APP_PUBLICATIONS`** — zero runtime DDL ever:
  1. **Pure EAV (`record_values` rows per `(record_id, field_id, value)`):** Cleanly supports arbitrary custom objects, multi-value fields, SQL partial unique indexes (`UNIQUE (workspace_id, field_id, normalized_value) WHERE deleted_at IS NULL`), and row-level diffs. **Key risk for #24/#25:** row amplification — 100,000 records × 15 fields = **1.5M synced value rows per workspace** in Zero's SQLite replica and browser IndexedDB, plus ZQL join/sort overhead across EAV rows.
  2. **Pure JSONB (`records.values jsonb`):** Zero row amplification (100,000 records = 100,000 rows), tiny IndexedDB footprint. **Key risk for #24/#25:** Zero maps `jsonb` to `json<T>()` and **ZQL currently has no JSON path filters or array operators** (`R:docs/research/zero.md` §3). Server-side ZQL filtering/sorting on custom fields is impossible with pure JSONB alone (forcing either client-side filtering over all hydrated workspace rows or a server query fallback), and Postgres cannot enforce per-element uniqueness inside a JSONB multi-value array without an extracted index/table.
  3. **Hybrid (`[INFERENCE]` strongest candidate for #25 to evaluate alongside #24's benchmarks):**
     - Static built-in tables (or a unified `records` table + typed columns/tables for `Person`, `Company`, `Deal` hot fields — email, domain, deal stage, amount, position, owner — so ZQL indexes, sorting, Kanban ordering per ADR 0012, and Outbound/Unibox queries stay native and fast).
     - Static metadata tables (`object_definitions`, `field_definitions`, `relation_definitions`, `field_options`) synced as ordinary rows (ADR 0003).
     - Static `record_links` table for all typed and polymorphic links.
     - Custom field storage chosen directly from #24's 100k-record Zero benchmark: either `custom_values jsonb` on `records` (plus an indexed `record_unique_values` or narrow EAV index table only for unique/filterable/multi-value fields) OR typed EAV `record_values` if Zero handles 1M+ rows within the `<100 ms` view-switch budget.

### 4.2 100,000 records/workspace fair-use line & Linear-grade UX (`<100 ms` view switch, `<1 s` cross-tab sync)

- **Twenty's model** relies on server-side Postgres SQL per view (no client-side local-first sync engine). View switching hits the network and Postgres indexes directly.
- **Attio's model** (and any Zero-backed static-schema model) must watch **row count and mutation fan-out**:
  - Keeping record edits to 1 row write (or 1 link row write) keeps Zero cross-tab sync well under `<1 s` (matching ADR 0012's single-row write philosophy).
  - Keeping built-in hot columns (`stage_id`, `position`, `amount_minor`, `currency`, `primary_email`, `name`) as native typed columns ensures Deal boards, People lists, Unibox matching, and Cmd+K `ILIKE` search (`R:docs/plan.md`) hit Zero's native SQLite/IVM indexes without JSONB or EAV joins.
  - **Handoff to #24:** Benchmark Zero IVM, memory, initial-sync time, and `<100 ms` view-switch latency at 100k records for (a) pure EAV (`record_values`), (b) JSONB with client-side filter/sort vs. server-side query, and (c) hybrid typed + selective sidecar values.

### 4.3 Single write path (`packages/core`), ADR 0003 customization rows, audit & undo

- **Static metadata rows fit ADR 0003 natively:** `object_definitions`, `field_definitions`, `relation_definitions`, `field_options`, and `label_overrides` are ordinary Zero-synced Postgres rows mutated through `packages/core` `(tx, actor, input)` behind `can()`.
- **Undo & change requests become trivial (impossible with Twenty's DDL):**
  - Because creating, renaming, archiving, or deleting a custom object/field/relation is pure DML inside a Drizzle transaction (not irreversible `DROP TABLE`/`DROP COLUMN`), **every schema action writes an audit row, supports Kyla team `Change request` staging, and can be undone** (`UX contract #4`).
  - Following Attio's archive-first rule (no hard-drop on fields; soft-delete `deleted_at`/`archived_at` on custom objects, fields, and links) prevents accidental data loss and makes undo a single transactional restore.
  - Following both Attio and Twenty on **immutability of `type` after creation** (and Attio's rule of decoupling UI `label` from immutable/explicit `slug`) eliminates risky data-coercion migrations while keeping API/MCP/Workflow references stable.

### 4.4 Protected built-in objects (`Person`, `Company`, `Deal`)

- **Borrow from both Twenty and Attio:**
  - Keep `Person`, `Company`, and `Deal` registered in the **same `object_definitions` / `field_definitions` metadata tables** as custom objects, marked `is_system = true` (cannot be deleted; core Outbound/Pipeline fields like `Deal.stage_id`, `Deal.position`, `Person.email` protected from deletion/retyping).
  - Support renaming (`"rename Deals to Projects"` in `R:docs/plan.md` POC & Beta 7) via **label overrides** (Twenty's `overrides` / ADR 0003 `label_overrides`) while keeping canonical `slug`s (`person`, `company`, `deal`) immutable so APIs, Kyla tools, Plays, and plugins never break.
  - Allow custom fields and arbitrary links on built-ins identically to custom objects.

### 4.5 Polymorphic links (Notes, Unibox, Tasks/Workflows) and typed relations

- **Borrow Attio's link model, reject Twenty's `MORPH_RELATION` DDL:**
  - A single static `record_links` table (or polymorphic `(target_object_id, target_record_id)` references) handles:
    - **Typed bidirectional relations (1:1, 1:N, N:1, M:N, self-relations):** Driven by paired `relation_definitions` rows (using Attio's `source_is_multi × target_is_multi` cardinality model) pointing at the same link relation ID. `packages/core` validates allowed target objects and enforces cardinality (backed by partial unique indexes on `record_links` for 1:1 and N:1 sides so concurrent writes cannot violate cardinality!). Updating from either side writes the same link row, so the inverse side is **automatically consistent in Zero with zero double-writes**.
    - **Polymorphic links:** Notes, Unibox threads, Tasks, and Workflows attach to any built-in or custom record via `(target_object_id, target_record_id)` (or `record_links` with `allowed_object_ids = null` meaning any object). Adding a new custom object requires **zero** DDL and zero migrations to Unibox/Notes/Tasks.
  - **Twenty's junction-object lesson:** Keep the option open (for #26) to mark a custom object as a pass-through junction via a `junction_target_relation_id` metadata hint if users want M:N relations with edge properties (e.g., `Role` on `Person ↔ Project`), without adding edge-attribute complexity to `record_links` itself.

### 4.6 Future compatibility with Beta 6 plugins (ADR 0006)

- **Borrow Twenty's ownership & override contract (`SyncableEntity`):**
  - Include nullable `plugin_id` (or `source_owner`: `'system' | 'workspace' | 'plugin'`) and `universal_key` (deterministic stable identifier like `quickbooks:invoice_status`) on `object_definitions`, `field_definitions`, `field_options`, and `relation_definitions` from day one.
  - Store workspace admin customizations (renamed labels, reordered/deactivated options, icons) in separate override columns/rows (ADR 0003), never overwriting the plugin's base definition.
  - When Beta 6 plugins install/upgrade/uninstall (ADR 0006), `packages/core` reconciles plugin-declared objects/fields purely through transactional metadata rows behind `can()`—no DDL runner, no schema resets, and workspace overrides stay intact across plugin upgrades.

---

## Handoff questions for downstream tickets (#24–#27)

- **For #24 (Zero scale research) & #25 (Storage go/no-go):** Can Zero maintain `<100 ms` view switching and acceptable IndexedDB memory at 100k records/workspace with EAV `record_values` (1M–2M rows), or does Zero require a hybrid shape (`records` with JSONB custom values + indexed typed/unique sidecar table) or built-in-only fallback?
- **For #26 (Relation & polymorphic linking decision):** Should built-in hot links (`Person → Company`, `Deal → Company`) stay as direct FK columns on built-in tables (mirrored or unified with `record_links`), or should all links—including built-in relations and polymorphic Unibox/Notes/Tasks—converge on a single `record_links` table?
- **For #27 (Field types, validation, uniqueness, R2 files):** Should toggling `is_unique` or `is_required` on an existing field be **strict/retroactive** (Twenty's Postgres unique index—blocks if duplicates exist) or **prospective-only** (Attio—allows legacy duplicates)? And how should multi-value unique fields (`Person` emails, `Company` domains) be normalized and indexed across `records`?

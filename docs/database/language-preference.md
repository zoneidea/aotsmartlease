# Interface language: storage / database boundary

Implemented 23 December 2026. The TH/EN preference is browser-local presentation state, separate from the business data model.

| Runtime field | Allowed values | Current persistence | Database/API impact |
| --- | --- | --- | --- |
| UI language (`dmk-language-v1`) | `en`, `th`; missing/invalid defaults to `en` | Plain localStorage string, synchronized through browser storage events | No table, column, DTO field or endpoint added |

Switching changes website UI only. Both stored **and displayed** record values stay original: Building/Floor/Zone names, role/user names, statuses, signing snapshots, contract numbers, permission/report/dataset IDs and financial records. Dates, numbers and monetary units retain their existing presentation. Record select captions and canonical values stay original; independently defined UI options such as “All Buildings” can be translated. Existing JSON documents, mock fixtures, PostgreSQL Markdown DDL and executable SQL stay unchanged.

The existing expiry-email language setting is independent and continues to use its existing Admin/email mapping. Changing the UI language does not edit the email template or its configured language, nor send an email.

Account-level preference persistence is not implemented. If needed later, review a dedicated authenticated user-preference contract and migration rather than adding a language field to floor plans or leases. No proposed schema is treated as deployed.

See [language workflow and implementation](../LANGUAGE.md) and [browser storage dictionary](../JSON_SCHEMA.md).

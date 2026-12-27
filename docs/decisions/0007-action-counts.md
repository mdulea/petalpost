# Count actions without tracking visitors

Daily totals answer how often guests and hosts use each feature without storing a history for any individual. They cannot measure unique visitors or reconstruct a session.

Migration `004_action_counts.sql` adds the `action_counts` table, which counts a fixed set of actions per UTC day and page language.
The server counts `invitation_publish` when it stores a new invitation and `reply_submit` when it stores a new reply.
The editor and the guest view send `png_download`, `png_share`, `invitation_link_copy`, `invitation_link_share` and `calendar_add` to `/api/stats` after the action succeeds.
That route has no per-client cap, so the browser counts are approximate.
A row holds only the day, the action, the language and the count, and the retention job keeps every row.
Read the totals in the Neon console SQL editor with this query.

```sql
select day, action, lang, count from action_counts order by day desc, action, lang;
```

# Run invitation data in Frankfurt

Petalpost runs its Vercel functions and Neon database in Frankfurt so account details and invitation replies are stored in the European Union. The redesign uses a separate database for its preview so the owner can assess it with production still on the previous deployment. The production database moves at release, and the previous database stays available for the rollback window.

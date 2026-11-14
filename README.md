# XDL-Management (separate app)

A Vite + React app, deployed on its own Vercel project. It uses the same Supabase project as Digital Ledger.

## Set up
1. New GitHub repository (for example XDL-MANAGEMENT). Upload everything in this folder.
2. Vercel: Add New > Project > pick that repository. Framework: Vite.
3. Environment variables (copy the two values from the Digital Ledger Vercel project):
   - VITE_SUPABASE_URL
   - VITE_SUPABASE_ANON_KEY
4. Supabase > Authentication > URL Configuration: add the new Vercel address to Redirect URLs.
5. Supabase > SQL Editor: run, in this order, supabase/004_xdl_levels.sql, 005_xdl_access_log.sql, 006_xdl_staff_hierarchy.sql.

## How staff join
1. Management (or a supervisor, for their own team) opens Staff > Invite someone, enters the email, department and rank, and receives an invite code.
2. They send the code to that person privately.
3. The person opens this app, taps "I have an invite", creates an account with the SAME email, signs in, and enters the code.

## Ranks
Agent -> Supervisor -> Group Supervisor -> Management. There is no limit on the number of staff or departments.
Only Management can end an appointment. Supervisors can restrict people below them. Every restriction needs a reason.
Everything is written to the activity log by the database.

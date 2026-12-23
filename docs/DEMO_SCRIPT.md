# OpsPilot – 3–5 Minute Demonstration Script

Use this script to record a clear, recruiter-friendly walkthrough video of the running application.

1. **Introduction & Login (0:00 – 0:25)**
   - Briefly state the problem OpsPilot solves (centralizing releases, readiness checks, deployments, and incidents in one MongoDB-backed MERN platform).
   - Mention honestly that OpsPilot tracks operational records and does not execute live cloud deployments.
   - Sign in on `/login` as `admin@opspilot.dev` (trigger a quick validation error first if you'd like to show error handling).

2. **Dashboard Overview (0:25 – 0:55)**
   - Highlight the 6 live KPI cards, Critical Alerts banner, and 4 Recharts visualizations (Deployment Trends, Outcomes pie, Incidents by Severity, Releases by Status).
   - Point out Upcoming Releases with live readiness progress bars and Recent Operational Activity.

3. **Create a Project (0:55 – 1:25)**
   - Open `/projects`, click **New Project**, create a sample service (e.g., `Edge Telemetry Collector`, key `ETC`).
   - Show search/filtering and open the Project Details page.

4. **Create a Release & Readiness Checklist (1:25 – 2:15)**
   - Open `/releases`, click **New Release**, add version `v1.0.0` linked to the project.
   - Open the Release Details page. Check **5 out of 6** items — point out **`83.33%`** readiness and the **Submit for Approval** button blocked with the missing requirement listed.
   - Check the **6th item** -> readiness hits **`100%` (Ready)**.

5. **Submit & Approve Release (2:15 – 2:45)**
   - Click **Submit for Approval**, add a comment, and show status change to `Ready for Approval`.
   - Open `/approvals` (Approval Queue), click **Approve**, and show the recorded entry in the Approval History timeline.

6. **Create Deployment Record (2:45 – 3:20)**
   - Open `/deployments`, click **Record Deployment**, select the approved release and `Production` environment.
   - Open Deployment Details, transition status `Pending -> In Progress -> Successful`, and show automatic duration calculation + release status syncing to `Deployed`.

7. **Report & Resolve Incident (3:20 – 4:05)**
   - Open `/incidents`, report a `High` or `Critical` incident linked to the project/deployment.
   - Open Incident Details, add an investigation note (status auto-moves to `Investigating`), then click **Resolve Incident** with resolution notes and show calculated resolution time.

8. **Audit Logs & Analytics CSV Export (4:05 – 4:45)**
   - Open `/audit-logs` to show every action just performed captured in the immutable ledger.
   - Open `/analytics`, filter by project/date range, and click **Export deployments CSV**.
   - Wrap up in 10 seconds mentioning Jest/Supertest (19/19 passing), Vitest (5/5 passing), and GitHub documentation.

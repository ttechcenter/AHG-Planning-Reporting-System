# African Holding Groups — Weekly Planning & Performance System
### Product Proposal Document
**Prepared by:** IT Department  
**Version:** 2.0  
**Date:** June 2026  
**Status:** Ready for CEO & Management Review

---

## Executive Summary

The **AHG Weekly Planning & Performance System** is a fully integrated, web-based organizational management platform purpose-built for African Holding Groups. It digitizes and centralizes the company's weekly planning cycle, resource mobilization tracking, sales performance monitoring, and executive reporting — replacing fragmented paper-based or spreadsheet workflows with a single, real-time platform accessible from any device.

This document presents the platform's capabilities, role structure, key features, and strategic value to leadership, department managers, and all staff.

---

## The Problem We Are Solving

| Pain Point | Current State | With This System |
|---|---|---|
| Weekly plans | Scattered across papers, WhatsApp, email | Centralized digital forms, always accessible |
| Reporting to CEO | Inconsistent, delayed, no standard format | Structured SWOT + resource reports, submitted digitally |
| Performance visibility | CEO has no real-time dept. view | Live departmental completion rates & financials |
| Sales tracking | Manual tallying, no trends | Animated charts by category, weekly & monthly |
| Resource mobilization | No consolidated view | Every dept's financial contributions tracked weekly |
| Employee accountability | No audit trail | Every plan, report, and update timestamped in the database |

---

## System Architecture

The platform is built on modern, production-grade technology:

- **Frontend:** React 18 + TypeScript + Tailwind CSS — fast, responsive, works on mobile & desktop
- **Backend & Database:** Supabase (PostgreSQL) — secure, scalable, real-time
- **Authentication:** Supabase Auth — email/password, role-based access control
- **Charts & Analytics:** Recharts — animated, interactive data visualizations
- **File Storage:** Supabase Storage — profile photos
- **Hosting:** Static web app — deployable to any CDN or Vercel/Netlify in minutes

All data is encrypted in transit (HTTPS) and at rest. Row-Level Security ensures every user can only access data appropriate to their role.

---

## User Roles & Access Matrix

| Feature | CEO (Founder) | CEO Office Head | Strategic Advisor | Dept. Manager | IT Admin | HR | Employee |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Submit own weekly plan | — | — | — | ✅ | ✅ | ✅ | ✅ |
| Submit SWOT + resource report | — | — | — | ✅ | ✅ | ✅ | ✅ |
| View all employee plans | ✅ | ✅ | ✅ | Dept only | ✅ | ✅ | — |
| Departmental plan status | ✅ | ✅ | ✅ | Dept only | — | ✅ | — |
| Monthly performance (dept) | ✅ | ✅ | ✅ | ✅ | — | ✅ | — |
| Resource mobilization view | ✅ | ✅ | ✅ | Dept only | — | ✅ | — |
| Sales charts & records | ✅ | ✅ | ✅ | ✅ | ✅ | — | — |
| Dept. summary widget | — | — | — | — | — | — | ✅ |
| Manage sales categories | — | — | — | — | ✅ | — | — |
| Manage users & roles | ✅ | — | — | — | ✅ | — | — |
| Manage departments | — | — | — | — | ✅ | — | — |
| Comment on employee plans | ✅ | — | — | ✅ (dept) | — | — | — |

---

## Core Features

### 1. Weekly Planning (All Staff)
Every employee, manager, and IT admin submits a structured weekly plan covering:
- **The 9 Ps Framework:** A-EPIE, Preparation, Principle, Plan, Perform, Productivity, Profit Implementation, Pragmatism, Persistence, Profit Evaluation
- **Daily breakdown:** Monday through Saturday
- **Multi-page plans** for high-volume weeks
- **Task completion tracking** with checkboxes
- **Auto-save** with manual save option
- **Download** as plain text
- **Telegram share** button for instant sharing

### 2. SWOT Reports & Resource Mobilization
Submitted weekly by employees and managers:
- **SWOT Analysis:** Strengths, Weaknesses, Opportunities, Threats
- **Financial Resource Mobilization:** ETB amount raised/mobilized with comment
- **Social Resource Mobilization:** Key relationships and partnerships
- **Departmental Work Summary**
- **Additional Work Notes**
- **Printable report modal** with full breakdown

### 3. Departmental Plans View (CEO, Senior Roles)
The CEO and senior roles see a **live dashboard card** for every department showing:
- Number of members
- Plans submitted this week
- Completion rate (color-coded: green ≥ 80%, amber ≥ 50%, red < 50%)
- Financial mobilized this week
- Click through to drill into that department's full plan details

### 4. Sales Performance Dashboard (Managers, CEO, IT Admin, Advisors)
A dedicated sales module with:
- **KPI cards:** This week's total, all-time total, active categories
- **Week-over-week growth** percentage
- **3 chart modes:** Area chart, bar chart, donut/pie chart
- **Animated transitions** on all charts for a live, premium feel
- **Sales entry form** to log weekly figures by category
- **Category color coding** for visual distinction

### 5. Sales Category Management (IT Admin)
The IT admin defines and manages all sales categories:
- Add / edit / delete categories
- Assign custom name, description, unit, and color
- Each category gets its own chart line/bar/slice
- Managers enter weekly figures against these categories

### 6. Employee Department Summary Widget
Every employee sees a summary of their own department at the bottom of their dashboard:
- Weekly & monthly financial mobilization (ETB)
- Weekly & monthly task completion rate
- Department member count
- 6-week financial trend mini-chart

### 7. Monthly Performance Report (CEO & Senior)
The CEO can navigate month-by-month and view a comprehensive department performance table:
- Plans submitted count
- Task completion rate with visual progress bar
- Financial contributions in ETB

### 8. User & Department Management (IT Admin + CEO)
- Add, edit, promote or remove users
- Assign roles and departments
- Add/delete departments
- Search and filter the user list

---

## Security & Data Integrity

- All tables enforce **Row-Level Security (RLS)** policies — no user can read or modify data outside their permission scope
- Authentication uses **Supabase Auth** — passwords hashed with bcrypt, tokens expire automatically
- No sensitive data is stored client-side beyond the authenticated session token
- The CEO email (`ceo@africanholding.com`) auto-receives the CEO role on registration

---

## Setup & Onboarding (5 Minutes)

1. **Create the CEO account** — register with `ceo@africanholding.com`
2. **Run the SQL setup script** in your Supabase SQL Editor (provided separately)
3. **Staff self-register** through the app
4. **IT Admin promotes users** to the appropriate role via the Users tab
5. The system is live and operational

---

## New Database Tables Added in v2.0

### `sales_categories`
| Column | Type | Description |
|---|---|---|
| id | uuid | Primary key |
| name | text | Category name (e.g. "Product Sales") |
| description | text | Optional description |
| color | text | Hex color for charts |
| unit | text | Currency/unit (default: ETB) |
| created_by | uuid | Which user created it |
| created_at | timestamptz | Creation timestamp |

### `sales_records`
| Column | Type | Description |
|---|---|---|
| id | uuid | Primary key |
| category_id | uuid | Foreign key to sales_categories |
| user_id | uuid | Who entered this record |
| department_id | uuid | Which department |
| department | text | Department name |
| week_start_date | date | Start of the week |
| amount | numeric | Sales amount in ETB |
| quantity | numeric | Optional quantity |
| notes | text | Optional notes |
| created_at / updated_at | timestamptz | Timestamps |

### Full SQL for all tables is provided in a separate script (see IT department).

---

## Strategic Value for Management

| Stakeholder | Value Delivered |
|---|---|
| **CEO (Founder)** | Real-time visibility into every department's plans, completion rates, financial contributions, and sales — without waiting for weekly meetings |
| **CEO Office Head** | Full operational oversight with resource mobilization and sales data always at hand |
| **Strategic Advisor** | Data-driven insights into organizational performance for strategy development |
| **Department Managers** | Streamlined plan submission, team plan monitoring, and sales reporting in one place |
| **IT Admin** | Complete system control — user roles, departments, sales categories, and own planning workflow |
| **HR** | Company-wide visibility into employee activity, workload, and resource contribution |
| **Employees** | Clear structure for weekly accountability; see how their department is performing |

---

## Roadmap Suggestions (Future Phases)

- **Mobile App** (React Native) for offline plan entry
- **Automated weekly email digest** to CEO with performance summary
- **Goal setting & OKR tracking** per department
- **Leave and attendance integration**
- **Push notifications** for plan submission deadlines
- **PDF export** of weekly reports with company branding
- **Multi-language support** (Amharic + English)
- **API integration** with external accounting systems for financial data sync

---

## Conclusion

The AHG Weekly Planning & Performance System transforms how African Holding Groups manages its workforce — from disconnected, manual processes to a unified, digital, real-time operations platform. It gives the CEO complete organizational visibility, empowers managers with the tools they need, and gives every employee a professional framework for their work week.

We recommend immediate full rollout to all staff and departments.

---

*For technical questions, contact the IT department.*  
*For access issues, contact the IT Admin user account.*

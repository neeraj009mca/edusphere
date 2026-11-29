# School workspace appearance and professional UI

The web workspace has a new responsive dashboard, contrast-aware controls, search and collapsible groups for existing navigation, responsive tables and forms, a refreshed sign-in page, and real-data quick actions. The mobile workspace has a refreshed header, record cards and school-accented actions. All existing module routes and forms remain accessible; no new dependencies.

## Configure a school
1. Sign in as a tenant administrator, create a school if needed, open Organization > School appearance.
2. Choose the school, enter display name, motto, 1–4 uppercase alphanumeric brand initials, color, default web theme and comfortable/compact layout.
3. Review the live preview and save. A school with one authorized appearance automatically uses it. In multi-school accounts choose a school appearance from the header; selection is presentation-only and is not a data filter. Users can override the web theme during their session. Mobile uses the school name, motto, initials, color and compact spacing; the dark theme is web-only.
4. The original basic branding form is retained and updates name/color without overwriting the new preferences. Branding is not a custom logo upload, domain mapping or authorization mechanism.

V21 adds four columns to the existing protected school_branding table. GET /api/v1/t/{tenant}/appearance returns only tenant-admin schools, teacher assigned-class schools or active linked-student schools for parents/students. PUT /api/v1/t/{tenant}/appearance/{school} requires an active tenant administrator; strict input validation, RLS and audit remain. The legacy branding API and export dataset remain, with the four new columns included in export. No external image URLs, HTML or arbitrary CSS allowed. Bright brand colors are darkened for a minimum 4.5:1 contrast against white button text.

CI covers the existing regressions, scoped read/write access, invalid settings, preserved legacy behavior, browser customization and responsive layout. Commercial UI acceptance, native device testing and independent accessibility review are still required.

## Coordinated color themes
Choose one of 12 named palettes: Royal Blue, Emerald Green, Royal Purple, Crimson Rose, Amber Gold, Graphite, Ocean Blue, Forest Green, Midnight Indigo, Ruby Red, Terracotta or Deep Plum. The visual theme cards show a miniature layout; the live preview shows the complete palette and selected light/dark mode. Choose a custom color to derive a coordinated palette automatically. The existing persisted accent is the source of truth, so previously saved school colors, APIs and database records remain compatible. Existing schools with one of the preset accents receive the matching palette; arbitrary colors receive a custom palette. Web sidebar, workspace background, dashboard welcome banner, metric highlights and controls follow the palette; mobile uses its coordinated header, background, tabs and action color. Web dark mode remains a separate preference; mobile remains light. The dashboard contains real existing metrics and permitted quick actions only. No schema migration, dependencies or permissions were changed.

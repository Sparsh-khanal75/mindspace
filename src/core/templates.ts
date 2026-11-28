/** Starter maps. Each template is plain outline data so it is easy to add more. */
import { createMap } from "./map";
import { fromOutline, type OutlineItem } from "./outline";
import type { MindMap } from "./types";

export interface Template {
  id: string;
  name: string;
  description: string;
  build: () => MindMap;
}

const o = (text: string, children: (string | OutlineItem)[] = [], note?: string): OutlineItem => ({
  text,
  ...(note ? { note } : {}),
  ...(children.length ? { children: children.map((c) => (typeof c === "string" ? { text: c } : c)) } : {}),
});

export const TEMPLATES: Template[] = [
  {
    id: "blank",
    name: "Blank map",
    description: "Start from a single central idea.",
    build: () => createMap("Central idea"),
  },
  {
    id: "brainstorm",
    name: "Brainstorm",
    description: "Problem, ideas, risks and next steps.",
    build: () =>
      fromOutline("Brainstorm", [
        o("Problem", ["Who is affected?", "What does success look like?"]),
        o("Ideas", ["Quick wins", "Big bets"]),
        o("Risks", ["Unknowns", "Dependencies"]),
        o("Next steps", ["Owner", "Deadline"]),
      ]),
  },
  {
    id: "incident-response",
    name: "Incident response plan",
    description: "NIST SP 800-61 lifecycle with concrete SOC actions.",
    build: () =>
      fromOutline(
        "Incident response",
        [
          o("Preparation", ["Playbooks & contact list", "Logging + EDR coverage", "Tabletop exercises"]),
          o("Detection & analysis", [
            o("Triage alert", ["Scope: hosts, users, IPs", "Severity & business impact"]),
            o("Collect evidence", ["Memory & disk images", "SIEM timeline", "Chain of custody"], "Preserve before you change anything."),
            "Map to MITRE ATT&CK",
          ]),
          o("Containment", ["Isolate hosts (EDR)", "Disable compromised accounts", "Block IOCs at firewall/proxy"]),
          o("Eradication", ["Remove persistence", "Patch exploited vulnerability", "Reset credentials"]),
          o("Recovery", ["Restore from clean backups", "Heightened monitoring", "Business sign-off"]),
          o("Post-incident", ["Lessons learned (blameless)", "Update detections", "Report to stakeholders"]),
        ],
        "Based on the NIST SP 800-61 incident handling lifecycle.",
      ),
  },
  {
    id: "stride",
    name: "STRIDE threat model",
    description: "Threats per STRIDE category with example mitigations.",
    build: () =>
      fromOutline("Threat model: web app", [
        o("Spoofing", ["Credential stuffing → MFA, rate limits", "Session hijack → secure cookies"]),
        o("Tampering", ["Parameter tampering → server-side validation", "Supply chain → pinned deps, SBOM"]),
        o("Repudiation", ["Missing audit trail → signed, centralised logs"]),
        o("Information disclosure", ["Verbose errors → generic messages", "IDOR → object-level authz"]),
        o("Denial of service", ["Expensive endpoints → quotas & caching"]),
        o("Elevation of privilege", ["Broken access control → deny by default", "Admin panel exposure → VPN/SSO"]),
      ]),
  },
  {
    id: "project",
    name: "Project plan",
    description: "Goals, scope, milestones, team and risks.",
    build: () =>
      fromOutline("Project plan", [
        o("Goals", ["Primary outcome", "Success metrics"]),
        o("Scope", ["In scope", "Out of scope"]),
        o("Milestones", ["MVP", "Beta", "Launch"]),
        o("Team", ["Owner", "Contributors", "Stakeholders"]),
        o("Risks", ["Technical", "Schedule", "Budget"]),
      ]),
  },
  {
    id: "study",
    name: "Study topic",
    description: "Break a subject into concepts, practice and resources.",
    build: () =>
      fromOutline("Topic to learn", [
        o("Core concepts", ["Definitions", "How it works", "Common mistakes"]),
        o("Practice", ["Exercises", "Past questions", "Mini project"]),
        o("Resources", ["Course / book", "Videos", "Cheat sheet"]),
        o("Review", ["Spaced repetition", "Teach it to someone"]),
      ]),
  },
];

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/** Shown on first launch: a map that explains the app by being one. */
export const WELCOME = (): MindMap =>
  fromOutline(
    "Welcome to mindspace",
    [
      o("Capture", [
        o("Tab adds a child", [], "Start typing right away; Enter saves."),
        "Enter adds a sibling",
        "F2 or double-click to edit",
      ]),
      o("Organise", ["Drag a node onto another to move it", "Alt + ↑/↓ reorders", "Click the dot to collapse"]),
      o("Connect", ["L links two related ideas", "Notes live in the side panel"]),
      o("Find", ["Ctrl + K searches text and notes", "Arrow keys walk the map"]),
      o("Share", ["Export Markdown, JSON, SVG or PNG", "Import or paste Markdown outlines"]),
      o("Private by default", ["Saved in your browser", "No account, no server"]),
    ],
    "Press ? at any time to see every keyboard shortcut.",
  );

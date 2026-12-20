// Terms and phrases that search treats as related, used only when a query has no exact match.
//
// This is the project's own editorial list for search. It is not part of the dataset or the schema, and no
// framework publishes it. A group says its terms are related for search, not that they are identical in meaning.
//
// Rules for the list:
// - Each phrase is lower case, with hyphens written as spaces, single spaces between words, and no punctuation.
// - A phrase matches on word boundaries, and also matches its plural with a final "s", so list the singular.
// - No phrase appears in two groups. A longer phrase in the query wins over a shorter one inside it.
// - Every group holds at least one phrase that occurs in the data, or it could never find anything.
// - Groups stay tight: concepts that a specialist keeps apart go in separate groups, or stay out.
// tests/search-synonyms.test.ts checks these rules against dist/crosswalk.json.

export const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  // Access and identity
  [
    "rbac",
    "iam",
    "role based access control",
    "identity and access management",
    "access control",
    "role based access",
    "least privilege",
    "access management",
    "access right",
    "privileged access",
    "permission",
  ],
  ["mfa", "2fa", "multi factor authentication", "two factor authentication", "multi factor", "authentication"],

  // Risk management
  ["mrm", "model risk management", "model risk", "model validation", "independent validation"],
  [
    "tprm",
    "third party risk management",
    "third party",
    "third parties",
    "vendor",
    "supplier",
    "outsourcing",
    "service provider",
  ],
  ["kri", "key risk indicator", "risk indicator", "risk metric"],
  ["kpi", "key performance indicator", "performance indicator", "performance metric"],
  ["risk appetite", "risk tolerance", "risk threshold"],
  ["materiality", "risk tiering", "risk tier", "risk rating", "risk classification", "criticality"],
  ["three lines of defence", "three lines of defense", "lines of defence", "lines of defense", "three lines", "first line", "second line", "third line"],
  ["senior management", "top management", "senior leadership", "c suite", "executive management"],
  ["raci", "responsibility assignment matrix", "responsibility matrix", "roles and responsibilities"],
  ["shadow ai", "shadow it", "unsanctioned", "unapproved ai"],
  ["inventory", "catalogue", "catalog", "registry", "ai register", "model register", "use case register"],

  // Human oversight and recourse
  [
    "hitl",
    "hotl",
    "human in the loop",
    "human on the loop",
    "human over the loop",
    "human oversight",
    "human review",
    "human intervention",
    "human involvement",
  ],
  ["recourse", "redress", "appeal", "complaint", "contest"],

  // Data and privacy
  ["pii", "personally identifiable information", "personal data", "personal information"],
  ["dpia", "data protection impact assessment", "privacy impact assessment"],
  ["fria", "fundamental rights impact assessment", "fundamental rights"],
  ["lineage", "provenance"],
  ["dlp", "data loss prevention", "data leakage prevention", "data leakage", "leakage", "exfiltration", "data exfiltration"],

  // Models and AI types
  ["llm", "large language model", "language model"],
  ["genai", "generative ai"],
  ["gpai", "general purpose ai", "foundation model"],
  ["ai agent", "agentic ai", "agentic", "autonomous agent", "multi agent"],
  ["rag", "retrieval augmented generation", "retrieval"],
  ["nlp", "natural language processing", "natural language"],
  ["chatbot", "virtual assistant", "conversational ai", "ai assistant"],
  ["facial recognition", "face recognition", "biometric"],

  // Model behaviour and testing
  ["xai", "explainable ai", "explainability", "explainable", "interpretability", "interpretable", "explanation"],
  ["drift", "model decay", "decay", "performance degradation", "model degradation"],
  ["hallucination", "hallucinate", "hallucinated", "confabulation", "fabrication", "fabricated"],
  ["red teaming", "red team", "adversarial testing", "penetration testing", "pen testing", "pentest", "ethical hacking"],
  ["prompt injection", "jailbreak", "jailbreaking"],
  ["guardrail", "safety filter", "content filter", "content filtering", "output filtering", "moderation"],
  ["qa", "quality assurance", "quality control"],
  ["uat", "user acceptance testing", "acceptance testing", "acceptance criteria"],
  ["model card", "system card", "datasheet", "model documentation", "factsheet"],

  // Generated content
  ["deepfake", "synthetic media", "synthetic content", "manipulated content"],
  ["watermark", "watermarking", "content provenance", "content credentials"],

  // Operations and change
  ["sdlc", "software development lifecycle", "system development lifecycle", "development lifecycle", "development life cycle"],
  ["mlops", "machine learning operations", "model registry", "versioning", "pipeline"],
  ["change management", "change control", "material change"],
  ["bcp", "business continuity planning", "business continuity", "disaster recovery", "continuity", "contingency", "fallback"],
  ["kill switch", "circuit breaker", "emergency stop", "off switch", "shutdown", "shut down"],
  ["rollback", "roll back"],
  ["audit trail", "audit log", "audit logging", "event log", "logging", "record keeping", "recordkeeping"],
  ["sla", "service level agreement", "service level"],
  ["poc", "proof of concept", "proof of value", "pilot"],
  ["decommissioning", "decommission", "retirement", "retire", "end of life", "phase out", "sunset"],
  ["sbom", "software bill of materials", "bill of materials", "supply chain"],
  ["cybersecurity", "cyber security", "information security", "infosec"],
  ["literacy", "upskilling", "reskilling", "awareness training"],

  // Financial services uses
  ["aml", "anti money laundering", "money laundering"],
  ["credit scoring", "credit score", "credit decisioning", "creditworthiness"],

  // British and American spellings
  ["operationalisation", "operationalization", "operationalise", "operationalize"],
  ["authorisation", "authorization", "authorised", "authorized", "authorising", "authorizing"],
  ["unauthorised", "unauthorized"],
  ["behaviour", "behavior", "behavioural", "behavioral"],
  ["labelling", "labeling", "labelled", "labeled"],
  ["minimisation", "minimization", "minimise", "minimize", "minimising", "minimizing"],
  ["anonymisation", "anonymization", "anonymised", "anonymized", "anonymising", "anonymizing"],
  ["pseudonymisation", "pseudonymization", "pseudonymised", "pseudonymized"],
  ["sanitisation", "sanitization", "sanitise", "sanitize", "sanitising", "sanitizing"],
  ["standardised", "standardized", "standardise", "standardize", "standardisation", "standardization"],
  ["prioritise", "prioritize", "prioritised", "prioritized", "prioritisation", "prioritization"],
  ["defence", "defense"],
  ["licence", "license"],
  ["modelling", "modeling", "modelled", "modeled"],
  ["artefact", "artifact"],
];

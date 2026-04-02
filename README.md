## 🏛️ Municipal Complaint Redressal System — n8n AI Workflow

An intelligent complaint processing pipeline built on **n8n** that automatically 
receives, validates, classifies, and responds to municipal complaints using an LLM.

### ⚙️ Workflow Overview
1. **Receive Complaint** — Accepts POST requests with complaint text
2. **Check Complaint Text** — Validates that input is non-empty
3. **Analyze Complaint** — AI agent classifies the complaint using a structured system prompt
4. **JSON Output Parser** — Validates and parses LLM output against a strict JSON schema
5. **Return Analysis** — Returns structured complaint data to the caller
6. **Return Error** — Handles invalid or empty inputs gracefully

### 📦 Output Fields
- `summary`, `category`, `subcategory`, `department`
- `priority` (Low / Medium / High)
- `location`, `missing_information`, `follow_up_question`
- `first_response_sla_hours` (6 / 24 / 48)

### 🛠️ Built With
- [n8n](https://n8n.io/) — Workflow automation
- OpenAI GPT — Complaint classification
- JSON Schema validation — Structured output enforcement

### 🚀 Use Case
Designed for civic tech applications where citizen complaints need to be 
automatically triaged, categorized, and routed to the correct municipal department.
```

---

**Topics/tags to add on GitHub:**
```
n8n, ai-workflow, llm, municipal, complaint-management, openai, json-schema, civic-tech, automation

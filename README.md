# 🐳 DockerHub MCP Server

## 📌 Overview
This project is a **Model Context Protocol (MCP)** server that integrates with **Docker Hub** and **OCI registries** to provide an AI-accessible interface for:
- Searching images
- Fetching metadata
- Listing tags
- Analyzing layers
- Comparing images
- Retrieving manifests
- And more...

The AI (via MCP) can call these tools in **real-time** to interact with Docker Hub programmatically.

---

## 🎯 Assignment Goal

The assignment asked us to:
1. Build an MCP server that can interact with Docker Hub.
2. Implement a set of tools:
   - **Core tools** like `docker_search_images`, `docker_get_image_details`, `docker_list_tags`, etc.
   - **Bonus tools** like vulnerability scanning, build history, base image tracking.
3. Use **TypeScript** with **strict validation**.
4. Add **clear logging, caching, and rate limiting**.
5. Provide a **clear README** for setup and usage.

We implemented **all required tools** + **all bonus tools** ✅.

---

## ⚙️ How the Project Works

### 📡 High-Level Flow
1. **Client / AI Agent** sends an MCP request:  
   Example: Search for `nginx` images.

2. **MCP Server (`index.ts`)**:
   - Receives request.
   - Validates input with **Zod schemas**.
   - Maps tool name → matching handler function in `implementations.ts`.

3. **Tool Implementation (`implementations.ts`)**:
   - Calls **DockerHubClient** functions.
   - Handles any transformation of data (like layer size totals).

4. **DockerHubClient (`dockerhub/client.ts`)**:
   - Makes HTTP calls to **Docker Hub API** and **OCI Registry API**.
   - Uses:
     - **Rate limiter** (`rateLimiter.ts`) → prevents exceeding API limits.
     - **Cache** (`cache.ts`) → speeds up repeat calls.
     - **Auth handler** (`dockerhub/auth.ts`) → fetches registry tokens.

5. **Response**:
   - Sent back as structured JSON.
   - AI can now process and display to the user.

---

## 📂 Project Structure
```
pixis-assignment/
│
├── src/
│   ├── index.ts                  # Main MCP server entry point, tool registration
│   │
│   ├── logger.ts                 # Winston logger configuration for structured logs
│   ├── cache.ts                  # LRU cache configuration for storing API results
│   ├── rateLimiter.ts            # Bottleneck rate limiter to control API calls
│   ├── types.ts                  # Shared TypeScript interfaces (e.g., LayerInfo)
│   │
│   ├── dockerhub/
│   │   ├── client.ts              # Docker Hub + OCI registry HTTP client
│   │   ├── auth.ts                # Handles Docker Hub authentication / token fetching
│   │
│   ├── tools/
│   │   ├── common.ts              # Zod schemas for request validation
│   │   └── implementations.ts     # Logic for each tool (core + bonus)
│   │
│   └── utils/
│       └── helpers.ts             # Optional helpers (string parsing, size formatting, etc.)
│
├── package.json
├── tsconfig.json
├── .env.example                   # Sample environment variables
├── .gitignore
├── README.md                      # Detailed developer guide + tool examples
└── node_modules/

```


---

## 📜 File-by-File Explanation

### **1. index.ts**
- **Registers all tools** in the `tools` object.
- **Validates inputs** using schemas from `tools/common.ts`.
- **Maps requests** to handlers in `tools/implementations.ts`.
- **Starts the MCP server** over stdio.

### **2. tools/common.ts**
- Contains **Zod schemas**:
  - `ImageInput`
  - `ImageTagInput`
  - `SearchInput`
- Ensures tools only receive valid parameters.

### **3. tools/implementations.ts**
- Actual **logic for each tool**.
- Example: `docker_compare_images`:
  1. Calls `analyzeLayers` on both images.
  2. Finds common/unique layers.
  3. Returns comparison results.

### **4. dockerhub/client.ts**
- Talks directly to **Docker Hub API** & **OCI registry**.
- Handles search, repo details, tags, manifests, vulnerabilities.
- Uses `cache.ts` to store responses.
- Uses `rateLimiter.ts` to throttle requests.

### **5. dockerhub/auth.ts**
- Gets **JWT tokens** from Docker Hub for private/registry API access.

### **6. cache.ts**
- Uses **LRU Cache**.
- Stores responses to reduce API calls.

### **7. rateLimiter.ts**
- Uses **Bottleneck** to limit requests/sec.

### **8. logger.ts**
- Uses **Winston** for structured logs.

---

## 🧠 AI Integration

This project integrates with **Model Context Protocol (MCP)** to enable AI-powered agents (such as ChatGPT with MCP plugin support) to execute Docker Hub operations in a **structured**, **validated**, and **secure** way.

### How AI Works Here
1. **MCP Server Role**  
   - The MCP server acts as a **bridge** between the AI agent and Docker Hub APIs.  
   - The AI agent sends **structured requests** containing:
     - The **tool name** (e.g., `docker_search_images`)
     - The **parameters** (e.g., `query`, `pageSize`, `page`)
   - This ensures predictable execution and reduces the risk of malformed or malicious requests.

2. **Structured Request → Validation**  
   - All incoming requests are validated using **Zod schemas** in `src/tools/common.ts`.  
   - Validation ensures:
     - Required parameters are present  
     - Data types are correct  
     - Invalid input is rejected **before** any API calls happen.

3. **Handler Execution**  
   - Each tool has a corresponding **handler function** inside `src/tools/implementations.ts`.  
   - These handlers:
     - Extract validated parameters
     - Call the `DockerHubClient` methods to interact with Docker Hub
     - Format and return the results

4. **Response Back to AI**  
   - The results are returned to the AI in a **clean JSON format**  
   - This enables the AI to:
     - Generate human-readable responses  
     - Process the data for further reasoning  
     - Chain multiple tool calls together when needed

---

## ⚙️ Tool Execution Flow

1. **Incoming MCP Request**  
   Example request format:
   ```json
   {
     "method": "tools/execute",
     "params": {
       "name": "docker_search_images",
       "arguments": { "query": "nginx", "pageSize": 10, "page": 1 }
     }
   }
   


## ⚠️ Error Handling

- Validation errors → descriptive messages.
- API errors → caught and returned.
- Handler errors → structured JSON.

```json
{
  "error": "InvalidInput",
  "message": "pageSize must be a number between 1 and 100."
}
```

## 🛠 Extending Tools

1. Define **Zod schema** in `tools/common.ts`.
2. Write **handler** in `tools/implementations.ts`.
3. Register the tool in `index.ts` `tools` map.

---

## 🔧 Troubleshooting

- **Server not starting**: Ensure Node 18+ is installed and `.env` variables are set.
- **Rate limit errors**: Adjust configuration in `rateLimiter.ts`.
- **Cache issues**: Clear LRU cache or restart the server.
- **Authentication errors**: Verify `dockerhub/auth.ts` is fetching tokens correctly.


## 🚀 Quick Start

```bash
# Clone repository
git clone https://github.com/yourusername/dockerhub-mcp-server.git
cd dockerhub-mcp-server

# Install dependencies
npm install

# Copy & edit environment variables
cp .env.example .env
```

## 📚 References

- [Docker Hub API Docs](https://docs.docker.com/docker-hub/api/latest/)
- [OCI Distribution Spec](https://github.com/opencontainers/distribution-spec)
- [Zod Validation](https://github.com/colinhacks/zod)
- [Bottleneck Rate Limiter](https://www.npmjs.com/package/bottleneck)
- [LRU Cache](https://www.npmjs.com/package/lru-cache)
- [Winston Logger](https://github.com/winstonjs/winston)

---

## ✅ Summary

- Fully functional **MCP server** for Docker Hub.
- Implements **core + bonus tools**.
- Supports **AI integration** with validated requests.
- Structured logging, caching, rate-limiting, and error handling.
- Extensible framework for new Docker tools.



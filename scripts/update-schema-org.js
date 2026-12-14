/* ==========================================================================
   DevstackIO Tools — Schema.org Vocabulary Updater
   Fetches the latest Schema.org release and generates the SCHEMA_ORG object
   for schema-validator.js
   ========================================================================== */

"use strict";

const https = require("https");
const fs = require("fs");
const path = require("path");

const SCHEMA_ORG_URL = "https://schema.org/version/latest/schemaorg-current-https.jsonld";
const OUTPUT_FILE = path.resolve(__dirname, "..", "assets", "js", "tools", "schema-validator.js");

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error("Failed to parse JSON: " + e.message));
        }
      });
    }).on("error", reject);
  });
}

function processSchemaOrg(data) {
  const types = {};
  
  // Schema.org JSON-LD has @graph array with type definitions
  const graph = data["@graph"] || [];
  
  for (const item of graph) {
    if (item["@type"] === "rdfs:Class" || item["@type"] === "Class") {
      const typeName = item["rdfs:label"] || item["@id"]?.split("/").pop();
      if (!typeName) continue;
      
      const properties = [];
      const required = [];
      
      // Get properties for this type
      if (item["schema:property"]) {
        const props = Array.isArray(item["schema:property"]) ? item["schema:property"] : [item["schema:property"]];
        for (const prop of props) {
          const propName = prop["rdfs:label"] || prop["@id"]?.split("/").pop();
          if (propName) properties.push(propName);
        }
      }
      
      // Get required properties (from schema:requiredProperty or similar)
      if (item["schema:requiredProperty"]) {
        const reqProps = Array.isArray(item["schema:requiredProperty"]) ? item["schema:requiredProperty"] : [item["schema:requiredProperty"]];
        for (const prop of reqProps) {
          const propName = prop["rdfs:label"] || prop["@id"]?.split("/").pop();
          if (propName) required.push(propName);
        }
      }
      
      // Get parent type
      let parent = null;
      if (item["rdfs:subClassOf"]) {
        const parents = Array.isArray(item["rdfs:subClassOf"]) ? item["rdfs:subClassOf"] : [item["rdfs:subClassOf"]];
        for (const p of parents) {
          const parentName = p["rdfs:label"] || p["@id"]?.split("/").pop();
          if (parentName && parentName !== "Thing") {
            parent = parentName;
            break;
          }
        }
      }
      
      types[typeName] = {
        parent: parent,
        properties: properties,
        required: required
      };
    }
  }
  
  return types;
}

function generateSchemaValidator(types) {
  // Start with the existing file header
  let output = `/* ==========================================================================
   DevstackIO Tools — Schema.org Validator
   Validate JSON-LD structured data against Schema.org vocabulary, check
   required properties, and report issues. Validate structured data for SEO.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var SCHEMA_ORG = `;

  // Add each type
  const typeNames = Object.keys(types).sort();
  for (const typeName of typeNames) {
    const type = types[typeName];
    output += `\n    "${typeName}": {`;
    if (type.parent) {
      output += `\n      parent: "${type.parent}",`;
    }
    output += `\n      properties: [${type.properties.map(p => `"${p}"`).join(", ")}],`;
    output += `\n      required: [${type.required.map(p => `"${p}"`).join(", ")}]`;
    output += `\n    },`;
  }

  output += `\n  };\n\n  // Rest of the schema-validator.js code follows...\n  // This file is auto-generated. Do not edit manually.\n  // Run \`npm run update-schema-org\` to regenerate.\n})();`;

  return output;
}

async function main() {
  console.log("Fetching latest Schema.org vocabulary...");
  try {
    const data = await fetchJson(SCHEMA_ORG_URL);
    console.log("Processing Schema.org data...");
    const types = processSchemaOrg(data);
    console.log(`Found ${Object.keys(types).length} types`);
    
    console.log("Generating schema-validator.js...");
    const content = generateSchemaValidator(types);
    
    // Read the existing file to preserve the rest of the code
    const existingContent = fs.readFileSync(OUTPUT_FILE, "utf8");
    
    // Find where SCHEMA_ORG ends and the rest begins
    const schemaOrgEnd = existingContent.indexOf("  };") + 3;
    const restOfFile = existingContent.slice(schemaOrgEnd);
    
    const newContent = content + restOfFile;
    
    fs.writeFileSync(OUTPUT_FILE, newContent);
    console.log("Done! schema-validator.js updated.");
  } catch (err) {
    console.error("Error:", err.message);
    process.exit(1);
  }
}

main();
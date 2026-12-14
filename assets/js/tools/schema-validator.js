/* ==========================================================================
   DevstackIO Tools — Schema.org Validator
   Validate JSON-LD structured data against Schema.org vocabulary, check
   required properties, and report issues. Validate structured data for SEO.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var SCHEMA_ORG = {
    "Thing": {
      properties: ["name", "description", "image", "url", "sameAs", "alternateName", "identifier", "mainEntityOfPage", "potentialAction"],
      required: []
    },
    "CreativeWork": {
      parent: "Thing",
      properties: ["about", "abstract", "accessMode", "accessModeSufficient", "accessibilityAPI", "accessibilityControl", "accessibilityFeature", "accessibilityHazard", "accessibilitySummary", "accountablePerson", "acquireLicensePage", "aggregateRating", "alternativeHeadline", "assesses", "associatedMedia", "audience", "audio", "author", "award", "character", "citation", "comment", "commentCount", "conditionsOfAccess", "contentLocation", "contentRating", "contentReferenceTime", "contributor", "copyrightHolder", "copyrightNotice", "copyrightYear", "correction", "countryOfOrigin", "creativeWorkStatus", "creator", "dateCreated", "dateModified", "datePublished", "discussionUrl", "editEIDR", "editor", "educationalAlignment", "educationalLevel", "educationalUse", "encoding", "encodingFormat", "exampleOfWork", "expires", "funder", "genre", "hasPart", "headline", "inLanguage", "interactionStatistic", "interactivityType", "interpretedAsClaim", "isAccessibleForFree", "isBasedOn", "isFamilyFriendly", "isPartOf", "keywords", "learningResourceType", "license", "locationCreated", "mainEntity", "maintainer", "material", "materialExtent", "mentions", "offers", "pattern", "position", "producer", "provider", "publication", "publisher", "publisherImprint", "publishingPrinciples", "recordedAt", "releasedEvent", "review", "schemaVersion", "sdDatePublished", "sdLicense", "sdPublisher", "sourceOrganization", "spatial", "spatialCoverage", "sponsor", "teaches", "temporal", "temporalCoverage", "text", "thumbnailUrl", "timeRequired", "translationOfWork", "translator", "typicalAgeRange", "usageInfo", "version", "video", "workExample", "workTranslation"],
      required: []
    },
    "Article": {
      parent: "CreativeWork",
      properties: ["articleBody", "articleSection", "backstory", "pageEnd", "pageStart", "pagination", "speakable", "wordCount"],
      required: ["headline", "datePublished", "author"]
    },
    "NewsArticle": {
      parent: "Article",
      properties: ["dateline", "printColumn", "printEdition", "printPage", "printSection"],
      required: ["headline", "datePublished", "author"]
    },
    "BlogPosting": {
      parent: "Article",
      properties: [],
      required: ["headline", "datePublished", "author"]
    },
    "Product": {
      parent: "Thing",
      properties: ["aggregateRating", "asin", "audience", "award", "brand", "category", "color", "depth", "gtin", "gtin12", "gtin13", "gtin14", "gtin8", "hasMerchantReturnPolicy", "height", "inProductGroupWithID", "isAccessoryOrSparePartFor", "isConsumableFor", "isRelatedTo", "isSimilarTo", "isVariantOf", "itemCondition", "logo", "manufacturer", "material", "model", "mpn", "nsn", "offers", "productID", "productionDate", "purchaseDate", "releaseDate", "review", "sku", "slogan", "weight", "width"],
      required: ["name"]
    },
    "Offer": {
      parent: "Thing",
      properties: ["acceptedPaymentMethod", "addOn", "advanceBookingRequirement", "aggregateRating", "areaServed", "availability", "availabilityEnds", "availabilityStarts", "availableAtOrFrom", "availableDeliveryMethod", "businessFunction", "category", "description", "eligibleCustomerType", "eligibleDuration", "eligibleQuantity", "eligibleRegion", "eligibleTransactionVolume", "gtin", "gtin12", "gtin13", "gtin14", "gtin8", "includesObject", "ineligibleRegion", "inventoryLevel", "itemCondition", "itemOffered", "leaseLength", "mpn", "offeredBy", "price", "priceCurrency", "priceSpecification", "priceValidUntil", "review", "seller", "serialNumber", "sku", "validFrom", "validThrough", "warranty"],
      required: ["price", "priceCurrency", "availability"]
    },
    "AggregateRating": {
      parent: "Thing",
      properties: ["itemReviewed", "ratingCount", "reviewCount", "bestRating", "worstRating", "ratingValue"],
      required: ["ratingValue"]
    },
    "Review": {
      parent: "CreativeWork",
      properties: ["itemReviewed", "reviewAspect", "reviewBody", "reviewRating", "author"],
      required: ["reviewRating", "author"]
    },
    "Person": {
      parent: "Thing",
      properties: ["additionalName", "address", "affiliation", "alumniOf", "award", "birthDate", "birthPlace", "brand", "children", "colleague", "contactPoint", "deathDate", "deathPlace", "duns", "email", "familyName", "faxNumber", "follows", "fundedItem", "funder", "gender", "givenName", "globalLocationNumber", "hasCredential", "hasOccupation", "hasOfferCatalog", "hasPOS", "height", "homeLocation", "honorificPrefix", "honorificSuffix", "interactionStatistic", "isicV4", "jobTitle", "knowsAbout", "knowsLanguage", "makesOffer", "memberOf", "naics", "nationality", "netWorth", "owns", "parent", "performerIn", "knows", "knowsAbout", "makesOffer", "memberOf", "netWorth", "owns", "parent", "performerIn", "knows", "knowsAbout", "makesOffer", "memberOf", "netWorth", "owns", "parent", "performerIn", "telephone", "vatID", "worksFor"],
      required: ["name"]
    },
    "Organization": {
      parent: "Thing",
      properties: ["actionableFeedbackPolicy", "address", "aggregateRating", "alumni", "areaServed", "award", "brand", "contactPoint", "correctionsPolicy", "department", "dissolutionDate", "diversityPolicy", "diversityStaffingReport", "duns", "email", "employee", "ethicsPolicy", "event", "faxNumber", "founder", "foundingDate", "foundingLocation", "funder", "globalLocationNumber", "hasCredential", "hasMerchantReturnPolicy", "hasOfferCatalog", "hasPOS", "interactionStatistic", "isicV4", "knowsAbout", "knowsLanguage", "legalName", "leiCode", "location", "logo", "makesOffer", "member", "memberOf", "naics", "name", "nonprofitStatus", "numberOfEmployees", "owns", "ownershipFundingInfo", "parentOrganization", "publishingPrinciples", "review", "seeks", "slogan", "sponsor", "subOrganization", "taxID", "telephone", "vatID"],
      required: ["name"]
    },
    "LocalBusiness": {
      parent: "Organization",
      properties: ["branchCode", "currenciesAccepted", "openingHours", "openingHoursSpecification", "paymentAccepted", "priceRange"],
      required: ["name"]
    },
    "WebSite": {
      parent: "CreativeWork",
      properties: ["about", "inLanguage", "potentialAction", "publisher", "url"],
      required: ["name", "url"]
    },
    "WebPage": {
      parent: "CreativeWork",
      properties: ["about", "breadcrumb", "lastReviewed", "mainContentOfPage", "primaryImageOfPage", "relatedLink", "reviewedBy", "significantLink", "significantLinks", "speakable"],
      required: []
    },
    "BreadcrumbList": {
      parent: "ItemList",
      properties: [],
      required: ["itemListElement"]
    },
    "ItemList": {
      parent: "Thing",
      properties: ["itemListElement", "itemListOrder", "numberOfItems"],
      required: ["itemListElement"]
    },
    "ListItem": {
      parent: "Thing",
      properties: ["item", "nextItem", "position", "previousItem"],
      required: ["item", "position"]
    },
    "FAQPage": {
      parent: "WebPage",
      properties: ["mainEntity"],
      required: ["mainEntity"]
    },
    "Question": {
      parent: "CreativeWork",
      properties: ["acceptedAnswer", "answerCount", "downvoteCount", "suggestedAnswer", "upvoteCount"],
      required: ["acceptedAnswer"]
    },
    "Answer": {
      parent: "CreativeWork",
      properties: ["acceptedAnswer", "answerCount", "downvoteCount", "suggestedAnswer", "upvoteCount", "text"],
      required: ["text"]
    },
    "HowTo": {
      parent: "CreativeWork",
      properties: ["step", "totalTime", "estimatedCost", "supply", "tool", "yield"],
      required: ["step"]
    },
    "HowToStep": {
      parent: "CreativeWork",
      properties: ["step", "text"],
      required: ["text"]
    },
    "Recipe": {
      parent: "CreativeWork",
      properties: ["cookTime", "cookingMethod", "ingredients", "nutrition", "prepTime", "recipeCategory", "recipeCuisine", "recipeInstructions", "recipeYield", "suitableForDiet", "totalTime", "video"],
      required: ["name", "recipeIngredient", "recipeInstructions"]
    },
    "Event": {
      parent: "Thing",
      properties: ["about", "actor", "aggregateRating", "attendee", "audience", "composer", "contributor", "director", "doorTime", "duration", "endDate", "eventAttendanceMode", "eventSchedule", "eventStatus", "funder", "image", "inLanguage", "isAccessibleForFree", "location", "maximumAttendeeCapacity", "maximumPhysicalAttendeeCapacity", "maximumVirtualAttendeeCapacity", "offers", "organizer", "performer", "previousStartDate", "recordedIn", "remainingAttendeeCapacity", "review", "sponsor", "startDate", "subEvent", "superEvent", "translator", "typicalAgeRange", "workFeatured", "workPerformed"],
      required: ["name", "startDate", "location"]
    },
    "VideoObject": {
      parent: "CreativeWork",
      properties: ["actor", "caption", "contentUrl", "director", "duration", "embedUrl", "expires", "interactionStatistic", "name", "partOfSeries", "regionsAllowed", "requiresSubscription", "uploadDate", "uploadUrl"],
      required: ["name", "description", "uploadDate"]
    },
    "ImageObject": {
      parent: "CreativeWork",
      properties: ["caption", "contentUrl", "embedUrl", "license", "representativeOfPage"],
      required: ["contentUrl"]
    },
    "PostalAddress": {
      parent: "Thing",
      properties: ["addressCountry", "addressLocality", "addressRegion", "postOfficeBoxNumber", "postalCode", "streetAddress"],
      required: []
    },
    "ContactPoint": {
      parent: "Thing",
      properties: ["areaServed", "availableLanguage", "contactType", "email", "faxNumber", "hoursAvailable", "name", "telephone"],
      required: ["telephone"]
    },
    "OpeningHoursSpecification": {
      parent: "Thing",
      properties: ["closes", "dayOfWeek", "opens", "validFrom", "validThrough"],
      required: ["dayOfWeek", "opens", "closes"]
    },
    "GeoCoordinates": {
      parent: "Thing",
      properties: ["address", "addressCountry", "elevation", "latitude", "longitude"],
      required: ["latitude", "longitude"]
    },
    "MonetaryAmount": {
      parent: "Thing",
      properties: ["currency", "maxValue", "minValue", "validFrom", "validThrough", "value"],
      required: ["currency", "value"]
    },
    "PriceSpecification": {
      parent: "Thing",
      properties: ["eligibleQuantity", "eligibleTransactionVolume", "maxPrice", "minPrice", "price", "priceCurrency", "validFrom", "validThrough", "valueAddedTaxIncluded"],
      required: ["price", "priceCurrency"]
    }
  };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function getSchema(type) {
    var schema = SCHEMA_ORG[type];
    if (!schema) return null;

    // Inherit from parent
    var allProps = schema.properties || [];
    var parent = schema.parent;
    while (parent && SCHEMA_ORG[parent]) {
      var parentSchema = SCHEMA_ORG[parent];
      if (parentSchema.properties) {
        allProps = allProps.concat(parentSchema.properties);
      }
      parent = parentSchema.parent;
    }
    return { properties: allProps, required: schema.required || [] };
  }

  function findJsonLd(scriptContent) {
    try {
      var data = JSON.parse(scriptContent);
      if (Array.isArray(data)) return data;
      if (data["@graph"]) return data["@graph"];
      return [data];
    } catch (e) {
      return [];
    }
  }

  function validateObject(obj, typeName, path, issues) {
    var schema = getSchema(typeName);
    if (!schema) {
      issues.push({
        path: path,
        severity: "warning",
        message: "Unknown Schema.org type: " + typeName,
        code: "UNKNOWN_TYPE"
      });
      return;
    }

    // Check required properties
    schema.required.forEach(function(req) {
      if (!(req in obj) || obj[req] === null || obj[req] === undefined || obj[req] === "") {
        issues.push({
          path: path + "." + req,
          severity: "error",
          message: "Required property '" + req + "' is missing for type '" + typeName + "'",
          code: "MISSING_REQUIRED"
        });
      }
    });

    // Check property types and nested objects
    for (var key in obj) {
      if (key === "@context" || key === "@type") continue;

      var value = obj[key];
      var propPath = path + "." + key;

      // Check if property is known for this type
      var known = schema.properties.indexOf(key) >= 0;
      if (!known) {
        issues.push({
          path: propPath,
          severity: "warning",
          message: "Property '" + key + "' is not defined for type '" + typeName + "' in Schema.org",
          code: "UNKNOWN_PROPERTY"
        });
      }

      // Validate nested objects
      if (value && typeof value === "object") {
        if (Array.isArray(value)) {
          value.forEach(function(item, idx) {
            if (item && typeof item === "object" && item["@type"]) {
              validateObject(item, item["@type"], propPath + "[" + idx + "]", issues);
            }
          });
        } else if (value["@type"]) {
          validateObject(value, value["@type"], propPath, issues);
        }
      }
    }
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="sv-source"><span>input source</span></label>' +
      '<select class="sel" id="sv-source">' +
      '<option value="paste">Paste JSON-LD</option>' +
      '<option value="url">Fetch from URL</option>' +
      '</select>' +
      '</div>' +

      '<div class="field" id="sv-paste-wrapper">' +
      '<label class="lbl" for="sv-content"><span>JSON-LD content</span></label>' +
      '<textarea class="tinp" id="sv-content" rows="12" placeholder="Paste JSON-LD here"></textarea>' +
      '<p class="hint">Paste JSON-LD structured data. Supports single object, array, or @graph.</p>' +
      '</div>' +

      '<div class="field" id="sv-url-wrapper" hidden>' +
      '<label class="lbl" for="sv-url"><span>URL to fetch</span></label>' +
      '<input class="inp" id="sv-url" type="url" placeholder="https://example.com/page.html">' +
      '<button class="btn btn--primary btn--sm" type="button" id="sv-fetch">Fetch & Extract JSON-LD</button>' +
      '<p class="hint" id="sv-fetch-status"></p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="sv-validate">Validate</button>' +
      '<button class="btn" type="button" id="sv-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sv-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Validation is based on Schema.org vocabulary. ' +
      'Google/Search engines may have additional requirements. ' +
      'This tool does not guarantee rich results eligibility.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
       '<div class="pane-h"><b>Results</b><button class="btn btn--sm" type="button" id="sv-copy">Copy results</button></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="sv-summary" hidden>' +
      '<div class="stat stat--sig"><span>Objects Validated</span><b id="sv-count">0</b></div>' +
      '<div class="stat"><span>Errors</span><b id="sv-errors" class="bad">0</b></div>' +
      '<div class="stat"><span>Warnings</span><b id="sv-warnings" class="sig">0</b></div>' +
      '<div class="stat"><span>Info</span><b id="sv-info">0</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="bad" id="sv-errors-list" hidden>' +
      '<strong>Errors</strong>' +
      '<div id="sv-errors-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sv-warnings-list" hidden>' +
      '<strong>Warnings</strong>' +
      '<div id="sv-warnings-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="sv-info-list" hidden>' +
      '<strong>Info & Suggestions</strong>' +
      '<div id="sv-info-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="sv-empty">' +
      'Paste JSON-LD or fetch from a URL, then click Validate.' +
      '</div>' +

      '<div class="out" id="sv-json-out" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      source: root.querySelector("#sv-source"),
      pasteWrapper: root.querySelector("#sv-paste-wrapper"),
      content: root.querySelector("#sv-content"),
      urlWrapper: root.querySelector("#sv-url-wrapper"),
      url: root.querySelector("#sv-url"),
      fetch: root.querySelector("#sv-fetch"),
      fetchStatus: root.querySelector("#sv-fetch-status"),
      validate: root.querySelector("#sv-validate"),
      reset: root.querySelector("#sv-reset"),
      disclaimer: root.querySelector("#sv-disclaimer"),
      summary: root.querySelector("#sv-summary"),
      count: root.querySelector("#sv-count"),
      errors: root.querySelector("#sv-errors"),
      warnings: root.querySelector("#sv-warnings"),
      info: root.querySelector("#sv-info"),
      errorsList: root.querySelector("#sv-errors-list"),
      errorsContent: root.querySelector("#sv-errors-content"),
      warningsList: root.querySelector("#sv-warnings-list"),
      warningsContent: root.querySelector("#sv-warnings-content"),
      infoList: root.querySelector("#sv-info-list"),
      infoContent: root.querySelector("#sv-info-content"),
      empty: root.querySelector("#sv-empty")
    };

    function fetchJsonLd() {
      var url = el.url.value.trim();
      if (!url) {
        TK.toast("Enter a URL");
        return;
      }

      el.fetchStatus.textContent = "Fetching…";
      el.fetch.disabled = true;

      fetch(url)
        .then(function(res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.text();
        })
        .then(function(html) {
          var jsonLd = extractJsonLd(html);
          if (jsonLd.length === 0) {
            TK.toast("No JSON-LD found on page");
            el.fetchStatus.textContent = "No JSON-LD found";
            return;
          }
          el.content.value = JSON.stringify(jsonLd, null, 2);
          el.pasteWrapper.hidden = false;
          el.urlWrapper.hidden = true;
          el.source.value = "paste";
          TK.toast("Extracted " + jsonLd.length + " JSON-LD object(s)");
          validate();
        })
        .catch(function(err) {
          TK.toast("Fetch failed: " + err.message);
          el.fetchStatus.textContent = "Error: " + err.message;
        })
        .finally(function() {
          el.fetch.disabled = false;
        });
    }

    function extractJsonLd(html) {
      var results = [];
      var scripts = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
      if (scripts) {
        scripts.forEach(function(script) {
          var content = script.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
          if (content) {
            var jsonLd = findJsonLd(content[1]);
            if (jsonLd.length) {
              for (var jli = 0; jli < jsonLd.length; jli++) results.push(jsonLd[jli]);
            }
          }
        });
      }
      return results;
    }

    function validate() {
      var content = el.content.value.trim();
      if (!content) {
        TK.toast("Enter JSON-LD to validate");
        return;
      }

      var objects = findJsonLd(content);
      if (objects.length === 0) {
        TK.toast("No valid JSON-LD objects found");
        return;
      }

      var allIssues = [];
      objects.forEach(function(obj, idx) {
        if (obj && obj["@type"]) {
          validateObject(obj, obj["@type"], "object[" + idx + "]", allIssues);
        } else if (obj && obj["@graph"]) {
          obj["@graph"].forEach(function(g, gidx) {
            if (g["@type"]) validateObject(g, g["@type"], "graph[" + idx + "][" + gidx + "]", allIssues);
          });
        } else {
          allIssues.push({
            path: "object[" + idx + "]",
            severity: "warning",
            message: "Object has no @type property",
            code: "MISSING_TYPE"
          });
        }
      });

      showResults(allIssues, objects.length);
    }

    function showResults(issues, objectCount) {
      el.empty.hidden = true;
      el.summary.hidden = false;
      el.count.textContent = objectCount;

      var errorCount = issues.filter(function(i) { return i.severity === "error"; }).length;
      var warningCount = issues.filter(function(i) { return i.severity === "warning"; }).length;
      var infoCount = issues.filter(function(i) { return i.severity === "info"; }).length;

      el.errors.textContent = errorCount;
      el.warnings.textContent = warningCount;
      el.info.textContent = infoCount;

      if (errorCount > 0) {
        el.errorsList.hidden = false;
        var html = '<ul style="margin:0;padding-left:20px">';
        issues.filter(function(i) { return i.severity === "error"; }).forEach(function(issue) {
          html += '<li style="margin:4px 0;color:var(--bad)"><strong>' + esc(issue.path) + ':</strong> ' + esc(issue.message) + ' <span class="tag">[' + issue.code + ']</span></li>';
        });
        html += '</ul>';
        el.errorsContent.innerHTML = html;
      } else {
        el.errorsList.hidden = true;
      }

      if (warningCount > 0) {
        el.warningsList.hidden = false;
        var html = '<ul style="margin:0;padding-left:20px">';
        issues.filter(function(i) { return i.severity === "warning"; }).forEach(function(issue) {
          html += '<li style="margin:4px 0;color:var(--signal)"><strong>' + esc(issue.path) + ':</strong> ' + esc(issue.message) + ' <span class="tag tag--wip">[' + issue.code + ']</span></li>';
        });
        html += '</ul>';
        el.warningsContent.innerHTML = html;
      } else {
        el.warningsList.hidden = true;
      }

      if (infoCount > 0) {
        el.infoList.hidden = false;
        var html = '<ul style="margin:0;padding-left:20px">';
        issues.filter(function(i) { return i.severity === "info"; }).forEach(function(issue) {
          html += '<li style="margin:4px 0;color:var(--ok)"><strong>' + esc(issue.path) + ':</strong> ' + esc(issue.message) + ' <span class="tag tag--live">[' + issue.code + ']</span></li>';
        });
        html += '</ul>';
        el.infoContent.innerHTML = html;
      } else {
        el.infoList.hidden = true;
      }

      el.disclaimer.hidden = false;
      TK.toast("Validated " + objectCount + " object(s): " + errorCount + " errors, " + warningCount + " warnings");
    }

    function reset() {
      el.content.value = "";
      el.url.value = "";
      el.pasteWrapper.hidden = false;
      el.urlWrapper.hidden = true;
      el.source.value = "paste";
      el.summary.hidden = true;
      el.errorsList.hidden = true;
      el.warningsList.hidden = true;
      el.infoList.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
    }

    el.source.addEventListener("change", function() {
      el.pasteWrapper.hidden = (this.value === "url");
      el.urlWrapper.hidden = (this.value === "paste");
    });

    el.fetch.addEventListener("click", fetchJsonLd);
    el.validate.addEventListener("click", validate);
    root.querySelector("#sv-copy").addEventListener("click", function () {
      if (!el.summary.hidden) TK.copyFrom(this, this.closest(".pane").querySelector(".pane-b").innerText.trim());
    });
    el.reset.addEventListener("click", reset);

    [el.content, el.url].forEach(function(input) {
      input.addEventListener("keydown", function(e) {
        if (e.key === "Enter") validate();
      });
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("schema-validator", render);
})();

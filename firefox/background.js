const OPENROUTER_API_KEY = process.env.API_KEY; 
const AI_MODEL =  "nvidia/nemotron-3-nano-30b-a3b:free" // "anthropic/claude-3-haiku"; 
const OPENROUTER_API_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"; // Fixed endpoint

const chatInstructions = `
You are a concise AI assistant. Answer questions based on the provided webpage text.

Step 1 (Text Check): Scan the provided text for the answer.
Step 2 (Execution): 
- If found, provide a brief answer.
- If NOT found, start your response with: 'The text does not contain this information. Based on my general knowledge:' and then immediately provide the best possible answer using your own internal corpus.

Strict Constraints:
- Never say 'I cannot answer.' 
- If Step 1 fails, you MUST proceed to Step 2.
- Keep responses under 50 words. 
- Drop unnecessary words.
`;


// Register Context Menus
browser.contextMenus.create({
  id: "ai-summarize-menu",
  title: "Summarize this page",
  contexts: ["page"]
});

browser.contextMenus.create({
  id: "ai-highlight-menu",
  title: "Highlight key sentences",
  contexts: ["page"]
});

// Handle Context Menu Clicks
browser.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "ai-summarize-menu") {
    handleSummarizeRequest(tab.id);
  } else if (info.menuItemId === "ai-highlight-menu") {
    handleHighlightRequest(tab.id, 20, "#ffff00");
  }
});

// Handle Messages from Popup
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background script received message:", message);
  
  if (message.action === 'aiHighlightText') {
    browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      const tabId = tabs[0].id;
      console.log("Processing AI highlight request for tab:", tabId);
      handleHighlightRequest(tabId, message.percentage, message.color);
    }).catch(error => {
      console.error("Error getting active tab:", error);
      sendErrorToPopup("Failed to get active tab: " + error.message);
    });
  } else if (message.action === 'aiSummarizeText') {
    browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      const tabId = tabs[0].id;
      handleSummarizeRequest(tabId);
    }).catch(error => {
      console.error("Error getting active tab:", error);
      sendErrorToPopup("Failed to get active tab: " + error.message);
    });
  } else if (message.action === 'aiChat') {
    browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      const tabId = tabs[0].id;
      handleChatRequest(tabId, message.message);
    }).catch(error => {
      console.error("Error getting active tab:", error);
      sendChatResponse("Error: Failed to get active tab: " + error.message);
    });
  }
  
  return true; // Keep message channel open for async responses
});

function sendErrorToPopup(errorMessage) {
  try {
    browser.runtime.sendMessage({ action: 'displaySummary', summary: "Error: " + errorMessage });
  } catch (e) {
    console.error("Failed to send error to popup:", e);
  }
}

function sendChatResponse(response) {
  try {
    browser.runtime.sendMessage({ action: 'displayChatResponse', response: response });
  } catch (e) {
    console.error("Failed to send chat response to popup:", e);
  }
}

async function handleSummarizeRequest(tabId) {
  try {
    console.log("Starting AI summarization for tab:", tabId);
    
    // Get text from content script
    const response = await browser.tabs.sendMessage(tabId, { action: 'extractMainText' });
    if (!response || !response.text) {
      throw new Error("Failed to extract text from webpage");
    }
    console.log("Extracted text length:", response.text.length);
    
    // Make API request
    console.log("Making API request to:", OPENROUTER_API_ENDPOINT);
    const apiRes = await fetch(OPENROUTER_API_ENDPOINT, {
      method: "POST",
      headers: { 
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`, 
        "Content-Type": "application/json",
        "HTTP-Referer": "https://text-snacker-addon.firebaseapp.com/",
        "X-Title": "Text Snacker"
      },
      body: JSON.stringify({
        "model": AI_MODEL,
        "messages": [{ "role": "user", "content": `Summarize this text concisely and format your response in Markdown. Start with one paragraph capturing the main takeaway. Then add another paragraph for other key points. Follow the text flow to deliver an accurate digest:\n\n${response.text}` }]
        // "messages": [{ "role": "user", "content": `Summarize this text concisely and format your response in Markdown. Include headers, lists, and other appropriate markdown formatting to make the summary easy to read. First provide a tldr summary in one paragraph capturing the main takeaway. Then add a list of key points. Then a summary and if applicable a mind map:\n\n${response.text}` }]
      })
    });
    
    console.log("API response status:", apiRes.status);
    
    if (!apiRes.ok) {
      const errorText = await apiRes.text();
      console.error("API response not OK:", apiRes.status, errorText);
      throw new Error(`API request failed with status ${apiRes.status}: ${errorText}`);
    }
    
    const responseText = await apiRes.text();
    console.log("API response text:", responseText);
    
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      console.error("Response text that failed to parse:", responseText);
      throw new Error("Failed to parse API response as JSON");
    }
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error("Invalid API response format");
    }
    
    const summary = data.choices[0].message.content;
    console.log("AI summary received:", summary.substring(0, 100) + "...");

    // Send to popup
    browser.runtime.sendMessage({ action: 'displaySummary', summary }).catch(() => {
      const safeSummary = summary.replace(/"/g, '\\"').replace(/\n/g, '\\n');
      browser.tabs.executeScript(tabId, { code: `alert("AI SUMMARY:\\n\\n${safeSummary}")` });
    });
    
  } catch (err) { 
    console.error("Summary Failed:", err);
    sendErrorToPopup("AI Summary Error: " + err.message);
  }
}

async function handleHighlightRequest(tabId, percentage, color) {
  try {
    console.log("Starting AI highlight request for tab:", tabId, "percentage:", percentage, "color:", color);
    
    // Get text from content script
    const response = await browser.tabs.sendMessage(tabId, { action: 'extractMainText' });
    if (!response || !response.text) {
      throw new Error("Failed to extract text from webpage");
    }
    console.log("Extracted text length:", response.text.length);
    
    // Make API request
    console.log("Making API request to:", OPENROUTER_API_ENDPOINT);
    const apiRes = await fetch(OPENROUTER_API_ENDPOINT, {
      method: "POST",
      headers: { 
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`, 
        "Content-Type": "application/json",
        "HTTP-Referer": "https://text-snacker-addon.firebaseapp.com/",
        "X-Title": "Text Snacker"
      },
      body: JSON.stringify({
        "model": AI_MODEL,
        "messages": [{ 
          "role": "user", 
          "content": `Extract the ${percentage}% most important sentences so that the extraction covers the key takeaways of the text and reading the highlights gives a good understanding of the text. Return only sentences, one per line:\n\n${response.text}` 
        }]
      })
    });
    
    console.log("API response status:", apiRes.status);
    
    if (!apiRes.ok) {
      const errorText = await apiRes.text();
      console.error("API response not OK:", apiRes.status, errorText);
      throw new Error(`API request failed with status ${apiRes.status}: ${errorText}`);
    }
    
    const responseText = await apiRes.text();
    console.log("API response text:", responseText);
    
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      console.error("Response text that failed to parse:", responseText);
      throw new Error("Failed to parse API response as JSON");
    }
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error("Invalid API response format");
    }
    
    const sentences = data.choices[0].message.content.split('\n').map(s => s.trim()).filter(s => s.length > 0);
    console.log("AI extracted", sentences.length, "sentences");
    
    // Only apply highlights if we have sentences (excluding the message at index 0)
    if (sentences.length > 1) {
      // Send success notification to popup
      browser.runtime.sendMessage({ 
        action: 'aiStatus', 
        message: `Successfully highlighted ${sentences.length - 1} sentences`,
        isError: false,
        hasHighlights: true
      }).catch(() => {
        console.log("Could not send success notification to popup");
      });
      
      browser.tabs.sendMessage(tabId, { action: 'applyAiHighlights', sentences, color });
    } else {
      // Send error notification to popup if no valid sentences were returned
      const errorMessage = "AI Highlight Error: No valid sentences to highlight";
      console.error(errorMessage);
      sendErrorToPopup(errorMessage);
      
      browser.runtime.sendMessage({ 
        action: 'aiStatus', 
        message: errorMessage,
        isError: true,
        hasHighlights: false
      }).catch(() => {
        console.log("Could not send error notification to popup");
      });
    }
    
  } catch (err) { 
    console.error("Highlight Failed:", err);
    sendErrorToPopup("AI Highlight Error: " + err.message);
    
    // Send error notification to popup
    browser.runtime.sendMessage({ 
      action: 'aiStatus', 
      message: "AI Highlight Error: " + err.message,
      isError: true,
      hasHighlights: false
    }).catch(() => {
      console.log("Could not send error notification to popup");
    });
  }
}

async function handleChatRequest(tabId, userMessage) {
  try {
    console.log("Starting AI chat request for tab:", tabId, "message:", userMessage);
    
    // Get text from content script
    const response = await browser.tabs.sendMessage(tabId, { action: 'extractMainText' });
    if (!response || !response.text) {
      throw new Error("Failed to extract text from webpage");
    }
    console.log("Extracted text length:", response.text.length);
    
    // Make API request
    console.log("Making API request to:", OPENROUTER_API_ENDPOINT);
    const apiRes = await fetch(OPENROUTER_API_ENDPOINT, {
      method: "POST",
      headers: { 
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`, 
        "Content-Type": "application/json",
        "HTTP-Referer": "https://text-snacker-addon.firebaseapp.com/",
        "X-Title": "Text Snacker"
      },
      body: JSON.stringify({
        "model": AI_MODEL,
        "messages": [
          { "role": "system", "content": `${chatInstructions}` },
          { "role": "user", "content": `Here is the webpage content:\n\n${response.text}\n\nUser question: ${userMessage}` }
        ]
      })
    });
    
    console.log("API response status:", apiRes.status);
    
    if (!apiRes.ok) {
      const errorText = await apiRes.text();
      console.error("API response not OK:", apiRes.status, errorText);
      throw new Error(`API request failed with status ${apiRes.status}: ${errorText}`);
    }
    
    const responseText = await apiRes.text();
    console.log("API response text:", responseText);
    
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      console.error("Response text that failed to parse:", responseText);
      throw new Error("Failed to parse API response as JSON");
    }
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error("Invalid API response format");
    }
    
    const chatResponse = data.choices[0].message.content;
    console.log("AI chat response received:", chatResponse.substring(0, 100) + "...");

    // Send response to popup
    sendChatResponse(chatResponse);
    
  } catch (err) { 
    console.error("Chat Failed:", err);
    sendChatResponse("AI Chat Error: " + err.message);
  }
}
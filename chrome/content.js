// Function to extract the main text content from the webpage
function extractMainText() {
  let mainContent = "";
  let mainElement = null;
  
  // Candidate selectors for main content
  const candidates = [];
  
  // First, try semantic main element
  const mainTag = document.querySelector("main");
  if (mainTag) {
    candidates.push({ element: mainTag, score: 100 });
  }
  
  // Try article element
  const article = document.querySelector("article");
  if (article) {
    candidates.push({ element: article, score: 90 });
  }
  
  // Wikipedia-specific: try mw-content-text or mw-body-content
  const wikiContent = document.querySelector("#mw-content-text, .mw-body-content");
  if (wikiContent) {
    // For Wikipedia, we need to exclude the references section within mw-content-text
    // The references are typically in <ol class="references"> or <div class="reflist">
    const references = wikiContent.querySelectorAll(".references, .reflist, .citation");
    references.forEach(ref => {
      // Temporarily remove references from consideration by hiding them
      ref.setAttribute('data-hidden-for-extraction', 'true');
    });
    
    const text = wikiContent.innerText;
    // Restore references
    references.forEach(ref => {
      ref.removeAttribute('data-hidden-for-extraction');
    });
    
    candidates.push({ element: wikiContent, score: 95, text: text });
  }
  
  // Try common content class selectors (but exclude footnotes/sidebars)
  const contentSelectors = [
    ".post-content", ".entry-content", ".main-content", 
    "#content", "#main", ".content", ".article-body",
    ".post-body", ".entry-body"
  ];
  
  contentSelectors.forEach(selector => {
    const el = document.querySelector(selector);
    if (el) {
      // Check if element or its ancestors contain reference-like content
      const isReferenceSection = (element) => {
        const className = (element.className || '').toLowerCase();
        const idName = (element.id || '').toLowerCase();
        return /footnote|sidebar|nav|menu|footer|comment|widget|reference|reflist|citation|bibliography|notes|sources/.test(className) ||
               /footnote|sidebar|nav|menu|footer|comment|widget|reference|reflist|citation|bibliography|notes|sources/.test(idName);
      };
      
      if (isReferenceSection(el)) {
        candidates.push({ element: el, score: 5 }); // Very low score
      } else {
        // Calculate a score based on text length and paragraph count
        const text = el.innerText;
        const textLength = text.trim().length;
        const paragraphCount = (text.match(/\n\s*\n/g) || []).length + 1;
        // Prefer elements with more paragraphs (indicating main content)
        const score = textLength * (1 + paragraphCount * 0.1);
        candidates.push({ element: el, score: score, text: text });
      }
    }
  });
  
  // If we have candidates, pick the one with highest score
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    mainElement = candidates[0].element;
    // Use the pre-computed text if available, otherwise get it now
    mainContent = candidates[0].text || mainElement.innerText;
  } else {
    // Fallback to body
    mainElement = document.body;
    mainContent = document.body.innerText;
  }
  
  console.log("Extracted main content from element:", mainElement.tagName, mainElement.className || mainElement.id);
  console.log("Extracted main content (first 200 chars):", mainContent.substring(0, 200) + "...");
  return { text: mainContent, element: mainElement };
}

// Function to clear all highlights
function clearHighlights() {
  try {
    document.querySelectorAll("span.text-snacker-highlight").forEach(span => {
      const parent = span.parentNode;
      if (parent) {
        while (span.firstChild) {
          parent.insertBefore(span.firstChild, span);
        }
        parent.removeChild(span);
      }
    });
    // Remove any remaining empty spans that might have been created
    document.querySelectorAll("span.text-snacker-highlight:empty").forEach(span => {
      if (span.parentNode) {
        span.parentNode.removeChild(span);
      }
    });
  } catch (error) {
    console.error("Error clearing highlights:", error);
  }
}

// Function to apply highlights based on sentences and color
function applyHighlights(sentencesToHighlight, color, targetElement = document.body) {
  console.log("applyHighlights called with", sentencesToHighlight.length, "sentences and color:", color);
  console.log("Sentences to highlight:", sentencesToHighlight);
  
  try {
    // Only clear highlights if we actually have sentences to highlight
    if (sentencesToHighlight && sentencesToHighlight.length > 0) {
      clearHighlights(); 
    }

    // Create 5-word patterns for each sentence
    const fiveWordPatterns = sentencesToHighlight
      .map(s => s.trim())
      .filter(s => s.length > 0)
      .map(sentence => {
        const words = sentence.split(/\s+/);
        const firstFiveWords = words.slice(0, 5).join(' ');
        return {
          original: sentence,
          pattern: firstFiveWords,
          fullSentence: sentence
        };
      })
      .filter(item => item.pattern.length > 0);

    console.log("5-word patterns to match:", fiveWordPatterns.map(p => p.pattern));

    const walk = document.createTreeWalker(targetElement, NodeFilter.SHOW_TEXT, null, false);
    let node;
    const nodesToReplace = [];

    // Check each text node for matches
    while ((node = walk.nextNode())) {
      let text = node.nodeValue;
      let hasMatch = false;
      let newHtml = text;

      fiveWordPatterns.forEach(item => {
        const pattern = item.pattern;
        // Escape special regex characters
        const escapedPattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`\\b${escapedPattern}\\b`, 'gi');
        
        if (regex.test(text)) {
          console.log(`Match found for pattern: "${pattern}"`);
          hasMatch = true;
          // Replace the full sentence with highlighted version
          newHtml = text.replace(new RegExp(`\\b${escapedPattern}\\b.*?(?=\\s*[.!?]|$)`, 'gi'), (match) => {
            const colorClass = color.startsWith('#') ? 'custom' : color;
            return `<span class="text-snacker-highlight ${colorClass}" ${color.startsWith('#') ? `style="background-color: ${color} !important;"` : ''}>${match}</span>`;
          });
        }
      });

      if (hasMatch) {
        nodesToReplace.push({ node, newHtml });
      }
    }

    console.log("Found", nodesToReplace.length, "nodes to replace");

    // Perform the replacement
    nodesToReplace.forEach(({ node, newHtml }) => {
      try {
        const wrapper = document.createElement("span");
        wrapper.innerHTML = newHtml;
        
        const parent = node.parentNode;
        if (parent) {
          parent.replaceChild(wrapper, node);
        }
      } catch (error) {
        console.error("Error replacing node:", error);
      }
    });

    // Scroll to view after a short delay
    setTimeout(() => {
      try {
        const firstHighlight = document.querySelector(".text-snacker-highlight");
        console.log("Found first highlight after timeout:", !!firstHighlight);
        if (firstHighlight) {
          console.log("Scrolling to first highlight");
          firstHighlight.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          console.log("No highlights found to scroll to");
        }
      } catch (error) {
        console.error("Error scrolling to highlight:", error);
      }
    }, 200);
  } catch (error) {
    console.error("Error in applyHighlights:", error);
  }
}

// Helper function to get stop words (a very basic list for demonstration)
function getStopWords() {
  return new Set([
    "a", "an", "the", "and", "but", "or", "for", "nor", "on", "at", "to", "from", "by", "of", "with", "in", "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did", "not", "no", "don`t", "can`t", "won`t", "wouldn`t", "couldn`t", "shouldn`t", "it", "its", "i", "me", "my", "you", "your", "he", "him", "his", "she", "her", "we", "us", "our", "they", "them", "their", "this", "that", "these", "those", "here", "there", "when", "where", "why", "how", "all", "any", "both", "each", "few", "more", "most", "other", "some", "such", "no", "nor", "not", "only", "own", "same", "so", "than", "too", "very", "s", "t", "can", "will", "just", "don", "should", "now"
  ]);
}

// Simplified Luhn summarization algorithm
function luhnSummarize(text, percentage) {
  console.log("Luhn: Input text length:", text.length);
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [];
  const trimmedSentences = sentences.map(s => s.trim()).filter(s => s.length > 0);
  console.log("Luhn: Number of sentences extracted:", trimmedSentences.length);
  if (trimmedSentences.length === 0) return [];

  const stopWords = getStopWords();
  const wordFrequencies = {};

  // 1. Calculate word frequencies for significant words (non-stop words)
  trimmedSentences.forEach(sentence => {
    const words = sentence.toLowerCase().match(/\b\w+\b/g) || [];
    words.forEach(word => {
      if (!stopWords.has(word)) {
        wordFrequencies[word] = (wordFrequencies[word] || 0) + 1;
      }
    });
  });

  // 2. Score each sentence by summing frequencies of its significant words
  const sentenceScores = trimmedSentences.map((sentence, index) => {
    let score = 0;
    const words = sentence.toLowerCase().match(/\b\w+\b/g) || [];
    words.forEach(word => {
      if (wordFrequencies[word]) {
        score += wordFrequencies[word];
      }
    });
    return { sentence: sentence, score: score, index: index };
  });

  // Sort sentences by score in descending order
  sentenceScores.sort((a, b) => b.score - a.score);

  // Select the top percentage of sentences (at least 1)
  const numToHighlight = Math.max(1, Math.ceil(trimmedSentences.length * (parseFloat(percentage) / 100)));
  const topSentences = sentenceScores.slice(0, numToHighlight);

  // Sort selected sentences by their original index to preserve document order
  topSentences.sort((a, b) => a.index - b.index);

  // Return only the sentence text
  return topSentences.map(item => item.sentence);
}

// TF-IDF summarization algorithm
function tfidfSummarize(text, percentage) {
  console.log("TF-IDF: Input text length:", text.length);
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [];
  const trimmedSentences = sentences.map(s => s.trim()).filter(s => s.length > 0);
  console.log("TF-IDF: Number of sentences extracted:", trimmedSentences.length);
  if (trimmedSentences.length === 0) return [];

  const stopWords = getStopWords();
  const wordDocFrequency = {}; // Document frequency for each word (number of sentences containing the word)
  const sentenceWordCounts = []; // Stores word counts for each sentence

  // 1. Preprocess sentences: calculate word frequencies per sentence and document frequencies
  trimmedSentences.forEach(sentence => {
    const words = sentence.toLowerCase().match(/\b\w+\b/g) || [];
    const wordCountsInSentence = {};
    words.forEach(word => {
      if (!stopWords.has(word)) {
        wordCountsInSentence[word] = (wordCountsInSentence[word] || 0) + 1;
      }
    });
    sentenceWordCounts.push(wordCountsInSentence);

    // Update document frequency for each word in this sentence
    Object.keys(wordCountsInSentence).forEach(word => {
      wordDocFrequency[word] = (wordDocFrequency[word] || 0) + 1;
    });
  });

  const totalSentences = trimmedSentences.length;

  // 2. Calculate TF-IDF scores for each sentence
  const sentenceScores = trimmedSentences.map((sentence, sentenceIndex) => {
    let score = 0;
    const wordCountsInSentence = sentenceWordCounts[sentenceIndex];

    Object.keys(wordCountsInSentence).forEach(word => {
      const termFrequency = wordCountsInSentence[word];
      const docFrequency = wordDocFrequency[word];
      if (docFrequency > 0) { // Avoid division by zero
        // Inverse Document Frequency: log(total_sentences / sentences_with_word)
        const idf = Math.log(totalSentences / docFrequency);
        // TF-IDF score for the word in this sentence
        score += termFrequency * idf;
      }
    });
    return { sentence: sentence, score: score, index: sentenceIndex };
  });

  // Sort sentences by TF-IDF score in descending order
  sentenceScores.sort((a, b) => b.score - a.score);

  // Select the top percentage of sentences (at least 1)
  const numToHighlight = Math.max(1, Math.ceil(trimmedSentences.length * (parseFloat(percentage) / 100)));
  const topSentences = sentenceScores.slice(0, numToHighlight);

  // Sort selected sentences by their original index to preserve document order
  topSentences.sort((a, b) => a.index - b.index);

  // Return only the sentence text
  return topSentences.map(item => item.sentence);
}

// TextRank summarization algorithm
function textrankSummarize(text, percentage) {
  console.log("TextRank: Input text length:", text.length);
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [];
  const trimmedSentences = sentences.map(s => s.trim()).filter(s => s.length > 0);
  console.log("TextRank: Number of sentences extracted:", trimmedSentences.length);
  if (trimmedSentences.length === 0) return [];

  const stopWords = getStopWords();
  
  // Step 1: Create sentence vectors
  const sentenceVectors = trimmedSentences.map(sentence => {
    const words = sentence.toLowerCase().match(/\b\w+\b/g) || [];
    const vector = {};
    words.forEach(word => {
      if (!stopWords.has(word)) {
        vector[word] = (vector[word] || 0) + 1;
      }
    });
    return vector;
  });

  // Step 2: Calculate similarity matrix
  const similarityMatrix = [];
  for (let i = 0; i < trimmedSentences.length; i++) {
    similarityMatrix[i] = [];
    for (let j = 0; j < trimmedSentences.length; j++) {
      if (i === j) {
        similarityMatrix[i][j] = 0; // No self-similarity
      } else {
        similarityMatrix[i][j] = cosineSimilarity(sentenceVectors[i], sentenceVectors[j]);
      }
    }
  }

  // Step 3: Apply TextRank algorithm
  const dampingFactor = 0.85; // Typical damping factor for PageRank
  const maxIterations = 100;
  const tolerance = 0.0001;
  
  // Initialize scores
  let scores = new Array(trimmedSentences.length).fill(1);
  
  for (let iter = 0; iter < maxIterations; iter++) {
    const newScores = [];
    let maxDiff = 0;
    
    for (let i = 0; i < trimmedSentences.length; i++) {
      let score = (1 - dampingFactor);
      
      // Sum of similarity scores from incoming links
      for (let j = 0; j < trimmedSentences.length; j++) {
        if (i !== j) {
          score += dampingFactor * similarityMatrix[j][i] * scores[j];
        }
      }
      
      newScores[i] = score;
      maxDiff = Math.max(maxDiff, Math.abs(newScores[i] - scores[i]));
    }
    
    scores = newScores;
    
    // Check for convergence
    if (maxDiff < tolerance) {
      break;
    }
  }

  // Step 4: Select top sentences based on scores
  const sentenceScores = trimmedSentences.map((sentence, index) => ({
    sentence: sentence,
    score: scores[index],
    index: index
  }));

  // Sort by score in descending order
  sentenceScores.sort((a, b) => b.score - a.score);

  // Select the top percentage of sentences (at least 1)
  const numToHighlight = Math.max(1, Math.ceil(trimmedSentences.length * (parseFloat(percentage) / 100)));
  const topSentences = sentenceScores.slice(0, numToHighlight);

  // Debug: Log the selected sentences for TextRank
  console.log("TextRank - Selected sentences:", topSentences.map(s => s.sentence.substring(0, 50) + '...').join(', '));

  // Sort selected sentences by their original index to preserve document order
  topSentences.sort((a, b) => a.index - b.index);

  // Return only the sentence text
  return topSentences.map(item => item.sentence);
}

// LexRank summarization algorithm
function lexrankSummarize(text, percentage) {
  console.log("LexRank: Input text length:", text.length);
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [];
  const trimmedSentences = sentences.map(s => s.trim()).filter(s => s.length > 0);
  console.log("LexRank: Number of sentences extracted:", trimmedSentences.length);
  if (trimmedSentences.length === 0) return [];

  const stopWords = getStopWords();
  
  // Step 1: Create sentence vectors
  const sentenceVectors = trimmedSentences.map(sentence => {
    const words = sentence.toLowerCase().match(/\b\w+\b/g) || [];
    const vector = {};
    words.forEach(word => {
      if (!stopWords.has(word)) {
        vector[word] = (vector[word] || 0) + 1;
      }
    });
    return vector;
  });

  // Step 2: Calculate similarity matrix
  const similarityMatrix = [];
  for (let i = 0; i < trimmedSentences.length; i++) {
    similarityMatrix[i] = [];
    for (let j = 0; j < trimmedSentences.length; j++) {
      if (i === j) {
        similarityMatrix[i][j] = 1; // Self-similarity is 1 for LexRank
      } else {
        similarityMatrix[i][j] = cosineSimilarity(sentenceVectors[i], sentenceVectors[j]);
      }
    }
  }

  // Step 3: Create stochastic matrix by normalizing rows
  const stochasticMatrix = [];
  for (let i = 0; i < trimmedSentences.length; i++) {
    stochasticMatrix[i] = [];
    const rowSum = similarityMatrix[i].reduce((sum, val) => sum + val, 0);
    
    for (let j = 0; j < trimmedSentences.length; j++) {
      stochasticMatrix[i][j] = rowSum > 0 ? similarityMatrix[i][j] / rowSum : 1 / trimmedSentences.length;
    }
  }

  // Step 4: Apply power iteration with damping factor
  const dampingFactor = 0.85; // Typical damping factor
  const maxIterations = 100;
  const tolerance = 0.0001;
  const n = trimmedSentences.length;
  
  // Initialize with uniform distribution
  let scores = new Array(n).fill(1/n);
  
  for (let iter = 0; iter < maxIterations; iter++) {
    const newScores = new Array(n).fill(0);
    
    // Apply power iteration with damping
    for (let i = 0; i < n; i++) {
      // Random jump component
      newScores[i] = (1 - dampingFactor) / n;
      
      // Matrix multiplication component
      for (let j = 0; j < n; j++) {
        newScores[i] += dampingFactor * stochasticMatrix[j][i] * scores[j];
      }
    }
    
    // Check for convergence
    let maxDiff = 0;
    for (let i = 0; i < n; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(newScores[i] - scores[i]));
    }
    
    scores = newScores;
    
    if (maxDiff < tolerance) {
      break;
    }
  }

  // Step 5: Select top sentences based on scores
  const sentenceScores = trimmedSentences.map((sentence, index) => ({
    sentence: sentence,
    score: scores[index],
    index: index
  }));

  // Sort by score in descending order
  sentenceScores.sort((a, b) => b.score - a.score);

  // Select the top percentage of sentences (at least 1)
  const numToHighlight = Math.max(1, Math.ceil(trimmedSentences.length * (parseFloat(percentage) / 100)));
  const topSentences = sentenceScores.slice(0, numToHighlight);

  // Debug: Log the selected sentences for LexRank
  console.log("LexRank - Selected sentences:", topSentences.map(s => s.sentence.substring(0, 50) + '...').join(', '));

  // Sort selected sentences by their original index to preserve document order
  topSentences.sort((a, b) => a.index - b.index);

  // Return only the sentence text
  return topSentences.map(item => item.sentence);
}

// Helper function to calculate cosine similarity between two vectors
function cosineSimilarity(vec1, vec2) {
  const dotProduct = Object.keys(vec1).reduce((sum, key) => {
    return sum + (vec1[key] || 0) * (vec2[key] || 0);
  }, 0);
  
  const magnitude1 = Math.sqrt(Object.values(vec1).reduce((sum, val) => sum + val * val, 0));
  const magnitude2 = Math.sqrt(Object.values(vec2).reduce((sum, val) => sum + val * val, 0));
  
  if (magnitude1 === 0 || magnitude2 === 0) return 0;
  
  return dotProduct / (magnitude1 * magnitude2);
}

// Listen for messages from the background script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Content script received message:", message);
  
  try {
    // Handle ping message to check if content script is loaded
    if (message.action === "ping") {
      sendResponse({ status: "loaded" });
      return true;
    }
    
    if (message.action === "extractMainText") {
      console.log("Extracting main text...");
      const result = extractMainText();
      console.log("Extracted text length:", result.text.length);
      sendResponse({ text: result.text, element: result.element });
      return true;
    } else if (message.action === "highlightText") {
      console.log("Message received: highlightText", message);
      console.log("Message received: highlightText", message.percentage);
      console.log("Message received: highlightText", message.method);
      const result = extractMainText();
      const mainText = result.text;
      const mainElement = result.element;
      console.log("Main text length:", mainText.length);
      console.log("Main element:", mainElement.tagName, mainElement.className || mainElement.id);
      let sentencesToHighlight = [];

      switch (message.method) {
        case "luhn":
          sentencesToHighlight = luhnSummarize(mainText, message.percentage);
          break;
        case "tf-idf":
          sentencesToHighlight = tfidfSummarize(mainText, message.percentage);
          break;
        case "textrank":
          sentencesToHighlight = textrankSummarize(mainText, message.percentage);
          break;
        case "lexrank":
          sentencesToHighlight = lexrankSummarize(mainText, message.percentage);
          break;
        default:
          sentencesToHighlight = luhnSummarize(mainText, message.percentage);
      }
      console.log("Sentences to highlight:", sentencesToHighlight);
      // Fix: Use document.body instead of mainElement to avoid flickering
      applyHighlights(sentencesToHighlight, message.color, document.body);
      console.log("Attempted to apply highlights with sentences:", sentencesToHighlight.length, "and color:", message.color);
      sendResponse({ status: "success" });
      return true;
    } else if (message.action === "clearHighlights") {
      console.log("Message received: clearHighlights");
      clearHighlights();
      sendResponse({ status: "success" });
      return true;
    } else if (message.action === "applyAiHighlights") {
      console.log("Message received: applyAiHighlights", message);
      // Skip index 0 (first element) which is a message, but include index 1 and beyond
      const sentencesToHighlight = message.sentences.length > 1 ? message.sentences.slice(1) : [];
      console.log("AI sentences to highlight:", sentencesToHighlight);
      applyHighlights(sentencesToHighlight, message.color);
      sendResponse({ status: "success" });
      return true;
    }
  } catch (error) {
    console.error("Error in message handler:", error);
    sendResponse({ status: "error", message: error.message });
    return true;
  }
  
  return false;
});

// Add a flag to indicate the content script is loaded
window.textSnackerLoaded = true;

// Add a CSS style for highlights dynamically
try {
  const style = document.createElement("style");
  style.textContent = `
    .text-snacker-highlight.yellow { background-color: yellow !important; }
    .text-snacker-highlight.green { background-color: lightgreen !important; }
    .text-snacker-highlight.blue { background-color: lightblue !important; }
    .text-snacker-highlight.orange { background-color: orange !important; }
    .text-snacker-highlight.pink { background-color: pink !important; }
    .text-snacker-highlight { padding: 1px 2px; border-radius: 2px; }
  `;
  document.head.appendChild(style);
  
  // Debug: Log that CSS was added
  console.log("Text Snacker CSS styles added to page");
} catch (error) {
  console.error("Error adding CSS styles:", error);
}


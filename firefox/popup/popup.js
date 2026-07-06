document.addEventListener('DOMContentLoaded', () => {
  const highlightPercentage = document.getElementById('highlight-percentage');
  const highlightMethod = document.getElementById('highlight-method');
  const colorSelection = document.getElementById('color-selection');
  const toggleHighlightButton = document.getElementById('toggle-highlight');
  const aiHighlightsButton = document.getElementById('ai-highlights');
  const aiSummaryButton = document.getElementById('ai-summary');
  const aiSummaryOutput = document.getElementById('ai-summary-output');
  const chatButton = document.getElementById('chat-button');
  const chatContainer = document.getElementById('chat-container');
  const chatOutput = document.getElementById('chat-output');
  const chatInput = document.getElementById('chat-input');
  const chatSendButton = document.getElementById('chat-send');
  const width = window.innerWidth;
  const isPopup = width > 0 && width <= 320;
  const root = document.documentElement;

  let currentHighlightColor = 'yellow';
  let isHighlighted = false;
  let isAiHighlighted = false;
  let isAiProcessing = false;
  let summaryTimeout;
  let chatTimeout; 

  if (isPopup) {
    root.classList.remove('is-sidebar');
    root.classList.add('is-popup');
  } else {
    root.classList.remove('is-popup');
    root.classList.add('is-sidebar');
  }

  console.log("Detected Width:", width, "Mode:", isPopup ? "Popup" : "Sidebar");

  // --- Helper: Append Chat Bubbles ---
  function appendBubble(text, sender) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}-bubble`;
    bubble.textContent = text;
    chatOutput.appendChild(bubble);

    // Show output box as flex if it's the first message
    if (chatOutput.style.display === 'none' || chatOutput.style.display === '') {
      chatOutput.style.display = 'flex';
    }

    // Auto-scroll to bottom
    chatOutput.scrollTop = chatOutput.scrollHeight;
  }

  // Load saved preferences
  browser.storage.local.get(['percentage', 'method', 'color']).then(result => {
    if (result.percentage) highlightPercentage.value = result.percentage;
    if (result.method) highlightMethod.value = result.method;
    if (result.color) {
      currentHighlightColor = result.color;
      updateColorSelection(result.color);
    }
  });

  highlightPercentage.addEventListener('change', (e) => browser.storage.local.set({ percentage: e.target.value }));
  highlightMethod.addEventListener('change', (e) => browser.storage.local.set({ method: e.target.value }));

  colorSelection.addEventListener('click', (event) => {
    if (event.target.classList.contains('color-box')) {
      currentHighlightColor = event.target.dataset.color;
      browser.storage.local.set({ color: currentHighlightColor });
      updateColorSelection(currentHighlightColor);
      // if (isHighlighted) updateButtonColor(currentHighlightColor);
    }
  });

  function updateColorSelection(selectedColor) {
    document.querySelectorAll('.color-box').forEach(box => {
      box.classList.toggle('selected', box.dataset.color === selectedColor);
    });
  }

  function updateButtonColor(color) {
    toggleHighlightButton.classList.remove('yellow', 'green', 'blue', 'orange', 'pink', 'custom');
    if (color.startsWith('#')) {
      toggleHighlightButton.style.background = `linear-gradient(135deg, ${color} 0%, ${adjustColor(color, -20)} 100%)`;
      toggleHighlightButton.classList.add('custom');
    } else {
      toggleHighlightButton.style.background = '';
      toggleHighlightButton.classList.add(color);
    }
  }

  function adjustColor(color, amount) {
    const num = parseInt(color.replace('#', ''), 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + amount));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amount));
    const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  }

  function resetButtonColor() {
    toggleHighlightButton.style.background = '';
    toggleHighlightButton.classList.remove('yellow', 'green', 'blue', 'orange', 'pink', 'custom');
    toggleHighlightButton.classList.add('green');
  }

  function showAiStatus(message, isError = false) {
    const existingStatus = document.getElementById('ai-status');
    if (existingStatus) existingStatus.remove();
    
    const statusElement = document.createElement('div');
    statusElement.id = 'ai-status';
    statusElement.style.cssText = `
      padding: 10px; margin: 10px 0; border-radius: 8px; font-size: 12px;
      text-align: center; font-weight: 500; animation: slideIn 0.3s ease;
      ${isError ? 'background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%); color: #c53030;' : 
                 'background: linear-gradient(135deg, #e6fffa 0%, #b2f5ea 100%); color: #2c7a7b;'}
    `;
    statusElement.textContent = message;
    aiHighlightsButton.parentNode.insertBefore(statusElement, aiHighlightsButton.nextSibling);
    
    setTimeout(() => {
      statusElement.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => statusElement.remove(), 300);
    }, 5000);
  }

  function resetAiButtons() {
    isAiProcessing = false;
    aiHighlightsButton.classList.remove('processing');
    aiHighlightsButton.disabled = false;
    aiSummaryButton.classList.remove('processing');
    aiSummaryButton.disabled = false;
  }

  // Local Toggle
  toggleHighlightButton.addEventListener('click', () => {
    browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      if (isHighlighted) {
        browser.tabs.sendMessage(tabs[0].id, { action: 'clearHighlights' });
        toggleHighlightButton.textContent = 'Highlight Text';
        isHighlighted = false;
        // resetButtonColor();
      } else {
        browser.storage.local.get(['percentage', 'method', 'color']).then(res => {
          browser.tabs.sendMessage(tabs[0].id, {
            action: 'highlightText',
            percentage: res.percentage || '10',
            method: res.method || 'luhn',
            color: res.color || 'yellow'
          });
          toggleHighlightButton.textContent = 'Clear Highlights';
          isHighlighted = true;
          // updateButtonColor(currentHighlightColor);
        });
      }
    });
  });

  // AI Highlights
  aiHighlightsButton.addEventListener('click', () => {
    if (isAiHighlighted) {
      browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
        browser.tabs.sendMessage(tabs[0].id, { action: 'clearHighlights' });
      });
      aiHighlightsButton.textContent = 'AI Highlights';
      isAiHighlighted = false;
      showAiStatus('AI highlights cleared');
    } else {
      isAiProcessing = true;
      aiHighlightsButton.textContent = 'Processing...';
      aiHighlightsButton.classList.add('processing');
      aiHighlightsButton.disabled = true;
      clearTimeout(summaryTimeout);
      
      browser.storage.local.get(['percentage', 'color']).then(result => {
        browser.runtime.sendMessage({
          action: 'aiHighlightText',
          percentage: result.percentage || '10',
          color: result.color || 'yellow'
        }).catch(() => {
          // if (isAiProcessing) {
          //   clearTimeout(summaryTimeout);
          //   showAiStatus('Error: Connection failed', true);
          //   resetAiButtons();
          //   aiHighlightsButton.textContent = 'AI Highlights';
          // }
        });
      });
      
      setTimeout(() => {
        if (isAiProcessing) {
          isAiProcessing = false;
          resetAiButtons();
          aiHighlightsButton.textContent = 'AI Highlights';
          showAiStatus('Error: AI processing timed out', true);
        }
      }, 15000); 
    }
  });

  // AI Summary
  aiSummaryButton.addEventListener('click', () => {
    isAiProcessing = true;
    aiSummaryOutput.textContent = 'Generating summary...';
    aiSummaryButton.textContent = 'Processing...';
    aiSummaryButton.classList.add('processing');
    aiSummaryButton.disabled = true;
    clearTimeout(summaryTimeout);

    // Show output box as flex if it's the first message
    if (aiSummaryOutput.style.display === 'none' || aiSummaryOutput.style.display === '') {
      aiSummaryOutput.style.display = 'block';
    }

    
    browser.runtime.sendMessage({ action: 'aiSummarizeText' }).catch(() => {
      // if (isAiProcessing) {
      //   clearTimeout(summaryTimeout);
      //   aiSummaryOutput.textContent = 'Error: Connection failed';
      //   resetAiButtons();
      //   aiSummaryButton.textContent = 'AI Summary';
      // }
    });
    
    setTimeout(() => {
      if (isAiProcessing && aiSummaryOutput.textContent === 'Generating summary...') {
        isAiProcessing = false;
        aiSummaryOutput.textContent = 'Error: AI summarization timed out';
        resetAiButtons();
        aiSummaryButton.textContent = 'AI Summary';
      }
    }, 15000);
  });

  // Listen for background responses
  browser.runtime.onMessage.addListener((message) => {
    if (message.action === 'displaySummary' || message.action === 'aiStatus') {
      isAiProcessing = false; 
      resetAiButtons();
    }

    if (message.action === 'displaySummary' && message.summary) {
      clearTimeout(summaryTimeout);
      // Render markdown content
      aiSummaryOutput.innerHTML = marked.parse(message.summary);
      aiSummaryButton.textContent = 'AI Summary';
      chatButton.style.display = 'block';
      resetAiButtons();
    } else if (message.action === 'aiStatus' && message.message) {
      if (message.isError && !message.hasHighlights) {
        showAiStatus(message.message, true);
        aiHighlightsButton.textContent = 'AI Highlights';
      } else if (!message.isError) {
        showAiStatus(message.message, false);
        aiHighlightsButton.textContent = 'Clear AI Highlights';
        isAiHighlighted = true;
      }
    } else if (message.action === 'displayChatResponse' && message.response) {
      clearTimeout(chatTimeout); // Defuse the timeout bomb!
      appendBubble(message.response, 'ai');
      chatSendButton.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();
    }
  });

  // Chat functionality
  chatButton.addEventListener('click', () => {
    chatContainer.style.display = chatContainer.style.display === 'none' ? 'block' : 'none';
    if (chatContainer.style.display === 'block') {
      chatInput.focus();
    }
  });

  chatSendButton.addEventListener('click', sendChatMessage);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  });

  function sendChatMessage() {
  const message = chatInput.value.trim();
  if (!message) return;

  appendBubble(message, 'user');
  
  chatInput.value = '';
  chatSendButton.disabled = true;
  chatInput.disabled = true;

  clearTimeout(chatTimeout);

  browser.runtime.sendMessage({
    action: 'aiChat',
    message: message
  }).catch((error) => {
    // // FIX: Only show this if the UI is still locked (meaning no response received yet)
    // if (chatInput.disabled) {
    //   clearTimeout(chatTimeout); 
    //   console.error("Communication error:", error);
    //   appendBubble('Error: Connection failed. Please refresh the page.', 'error');
    //   chatSendButton.disabled = false;
    //   chatInput.disabled = false;
    // }
  });

  chatTimeout = setTimeout(() => {
    // Only show timeout error if the UI is still locked
    if (chatInput.disabled) {
      appendBubble('Error: The AI is taking too long to respond.', 'error');
      chatSendButton.disabled = false;
      chatInput.disabled = false;
    }
  }, 20000); 
}

  updateColorSelection(currentHighlightColor);
});
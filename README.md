# Text Snacker Extension

A browser extension that enhances text reading with AI-powered features and local text highlighting options.

![workflow](./images/workflow.png)

## Features

### AI Features
- **Highlight Percentage**: Choose how much text to highlight (Nip 10% (default), Nibble 15%, Bite 25%)
- **Highlight Color**: Choose from various highlight colors (optioal, default is yellow)
- **AI Highlights**: Get AI-powered highlights of important text on the current page
- **AI Summary**: Generate a concise summary of the page content
- **Chat about this page**: Interact with an AI to ask questions about the current page content

### Local Highlighting
- **Highlight Method**: Select from different text analysis methods:
  - Luhn (frequency-based)
  - TF-IDF (statistics-based)
  - TextRank (graph-based)
  - LexRank (similarity-based)
- **Highlight Text**: Manually trigger text highlighting


## Screenshots

<img src="./images/Screenshot%201.png" alt="screenshot1" height="250"> &nbsp;&nbsp;&nbsp;&nbsp; 
<img src="./images/Screenshot%202.png" alt="screenshot2" height="250"> &nbsp;&nbsp;&nbsp;&nbsp;
<img src="./images/Screenshot%203.png" alt="screenshot3" height="250"> &nbsp;&nbsp;&nbsp;&nbsp; 
<img src="./images/Screenshot%204.png" alt="screenshot4" height="250"> &nbsp;&nbsp;&nbsp;&nbsp;
<br>
<img src="./images/Screenshot%205.png" alt="screenshot5" height="250"> &nbsp;&nbsp;&nbsp;&nbsp;
<img src="./images/Screenshot%206.png" alt="screenshot6" height="250">
<br>

## Installation

### Firefox
1. Download the extension files
2. Open Firefox and go to `about:debugging`
3. Click "This Firefox" and then "Load Temporary Add-on"
4. Select the `firefox` manifest file

### Chrome
1. Download the extension files
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the `chrome` folder

## Project Structure

```
text-snacker-addon/
├── chrome/              # Chrome extension files
│   ├── background.js
│   ├── content.js
│   ├── manifest.json
│   ├── icons/
│   ├── lib/
│   └── popup/
├── firefox/             # Firefox extension files
│   ├── background.js
│   ├── content.js
│   ├── manifest.json
│   ├── icons/
│   ├── lib/
│   └── popup/
└── README.md
```

## Dependencies

- [marked.min.js](https://github.com/markedjs/marked) - A Markdown parser and compiler

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Third-Party Libraries

The `marked.min.js` library is included under its own license. See [THIRD-PARTY-LICENSES](THIRD-PARTY-LICENSES) for details.
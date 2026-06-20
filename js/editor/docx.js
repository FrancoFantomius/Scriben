import { state, getPages } from './state.js';

/**
 * Exports the current editor contents to a Microsoft Word (.doc) file
 * using HTML/MSO wrapping.
 */
export function exportDocx() {
    const pages = getPages();
    if (pages.length === 0) {
        alert("The document is empty.");
        return;
    }

    const titleInput = document.getElementById('document-title');
    const title = titleInput ? titleInput.value.trim() : 'Untitled document';

    // Page formats map
    const formats = {
        a4: { width: '210mm', height: '297mm' },
        letter: { width: '8.5in', height: '11in' },
        legal: { width: '8.5in', height: '14in' },
        a5: { width: '148mm', height: '210mm' }
    };

    const currentFormat = state.currentDoc?.pageFormat || 'a4';
    const size = formats[currentFormat] || formats.a4;
    const fontFamily = state.currentDoc?.fontFamily || "'Google Sans', 'Noto Sans', sans-serif";

    // Clean and transform each page's content for Word
    const pageContents = pages.map((page) => {
        // Clone the page to manipulate without affecting the editor UI
        const clone = page.cloneNode(true);

        // Remove page-break widgets or format them specifically for Word
        const pageBreaks = clone.querySelectorAll('.page-break');
        pageBreaks.forEach(pb => {
            const wordPb = document.createElement('br');
            wordPb.style.cssText = 'page-break-before: always; clear: both; mso-break-type: section-break;';
            pb.replaceWith(wordPb);
        });

        // Strip contenteditable and spellcheck attributes
        clone.removeAttribute('contenteditable');
        clone.removeAttribute('spellcheck');

        return clone.innerHTML;
    });

    // Join the pages' content with a page break between each page
    const joinedContent = pageContents.join('\n<br style="page-break-before: always; clear: both; mso-break-type: section-break;" />\n');

    // MSO XML/HTML Template
    const htmlString = `
<html xmlns:o='urn:schemas-microsoft-com:office:office' 
      xmlns:w='urn:schemas-microsoft-com:office:word' 
      xmlns='http://www.w3.org/TR/REC-html40'>
<head>
    <meta charset="utf-8">
    <title>${title}</title>
    <!--[if gte mso 9]>
    <xml>
        <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
    </xml>
    <![endif]-->
    <style>
        @page {
            size: ${size.width} ${size.height};
            margin: 1in;
        }
        body {
            font-family: ${fontFamily};
            line-height: 1.6;
            color: #111827;
        }
        table {
            border-collapse: collapse;
            width: 100%;
            margin: 12px 0;
        }
        th, td {
            border: 1px solid #ccd1d9;
            padding: 8px 12px;
            text-align: left;
        }
        th {
            background-color: #f1f5f9;
            font-weight: 600;
        }
        img {
            max-width: 100%;
            height: auto;
            display: block;
        }
        /* Preserve alignment classes/styles */
        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .text-justify { text-align: justify; }
    </style>
</head>
<body>
    ${joinedContent}
</body>
</html>
    `.trim();

    // Create file blob with UTF-8 BOM to ensure Word renders characters properly
    const blob = new Blob(['\ufeff' + htmlString], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    // Sanitize document title for filename
    const filename = title.replace(/[^a-zA-Z0-9_\- ]/g, '') || 'ScribenDocument';
    a.download = `${filename}.doc`;
    document.body.appendChild(a);
    a.click();

    // Clean up DOM and memory
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

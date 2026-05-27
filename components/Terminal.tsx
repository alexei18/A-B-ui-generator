
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React from 'react';

// Simplified helper for UI components
export const parsePartialJson = (jsonStr: string) => {
    const result = { name: "", reasoning: "", htmlCode: "" };
    
    const extract = (key: string) => {
        const strictRegex = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
        const strictMatch = jsonStr.match(strictRegex);
        if (strictMatch) return strictMatch[1];

        const looseRegex = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)$`);
        const looseMatch = jsonStr.match(looseRegex);
        if (looseMatch) return looseMatch[1];
        
        return "";
    };

    result.name = extract("name");
    result.reasoning = extract("reasoning");
    
    let codeRaw = extract("htmlCode");
    if (codeRaw) {
        result.htmlCode = codeRaw
            .replace(/\\n/g, '\n')
            .replace(/\\"/g, '"')
            .replace(/\\\\/g, '\\')
            .replace(/\\t/g, '  ');
    }

    return result;
};

// We don't need a heavy Terminal UI for components, but keeping the file 
// for logic consistency if needed later. 
export const Terminal = () => null;

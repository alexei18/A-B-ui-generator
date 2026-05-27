
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { forwardRef, useEffect, useState, useRef, useMemo } from 'react';
import { generateImage } from '../services/geminiService';

interface UIPreviewProps {
  html: string;
  styleContext?: string;
  className?: string;
  id?: string;
}

export const UIPreview = forwardRef<HTMLDivElement, UIPreviewProps>(({ 
  html, 
  styleContext = "Professional modern UI", 
  className = "", 
  id 
}, ref) => {
  const [replacementMap, setReplacementMap] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const internalRef = (ref as React.MutableRefObject<HTMLDivElement>) || containerRef;
  const isProcessingRef = useRef(false);
  const currentHtmlRef = useRef(html);

  const processedHtml = useMemo(() => {
    let output = html;
    Object.entries(replacementMap).forEach(([placeholder, url]) => {
      const escapedPlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`src="${escapedPlaceholder}"`, 'g');
      output = output.replace(regex, `src="${url}"`);
    });
    return output;
  }, [html, replacementMap]);

  useEffect(() => {
    currentHtmlRef.current = html;
    if (!isProcessingRef.current && html.includes('AI_GEN:')) {
      processImages();
    }
  }, [html]);

  const processImages = async () => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    try {
      const rawHtml = currentHtmlRef.current;
      const imgRegex = /src="AI_GEN: ([^"]+)"/g;
      const matches: { full: string, prompt: string }[] = [];
      let match;
      while ((match = imgRegex.exec(rawHtml)) !== null) {
        const placeholder = `AI_GEN: ${match[1]}`;
        if (!replacementMap[placeholder]) {
          matches.push({ full: placeholder, prompt: match[1] });
        }
      }
      if (matches.length === 0) {
        isProcessingRef.current = false;
        return;
      }
      for (const item of matches) {
        const imageUrl = await generateImage(item.prompt);
        if (imageUrl) {
          setReplacementMap(prev => ({ ...prev, [item.full]: imageUrl }));
        }
      }
    } finally {
      isProcessingRef.current = false;
      if (currentHtmlRef.current.includes('AI_GEN:')) {
         setTimeout(processImages, 1500);
      }
    }
  };

  return (
    <div 
      id={id}
      ref={internalRef}
      className={`w-full h-full bg-white flex flex-col ${className}`}
    >
      <div 
        dangerouslySetInnerHTML={{ __html: processedHtml || '<div class="h-screen flex items-center justify-center text-neutral-100">Initializing Workspace...</div>' }} 
        className="w-full h-full flex flex-col"
      />
    </div>
  );
});

UIPreview.displayName = 'UIPreview';

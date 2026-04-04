'use client'

// ════════════════════════════════════════════
// MarkdownContent — rendu stylisé du Markdown généré par Claude
// Utilisé dans : Audit de conformité, Résultats, Chat juridique
// ════════════════════════════════════════════

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface Props {
  children: string
  className?: string
}

export default function MarkdownContent({ children, className = '' }: Props) {
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-[16px] font-bold text-[#0F1728] mt-6 mb-3 pb-2 border-b border-[#E4E8EF] first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-[14px] font-semibold text-[#1E3A5F] mt-5 mb-2 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-[13px] font-semibold text-[#3D4F6B] mt-4 mb-2 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-[12px] text-[#3D4F6B] leading-7 mb-3 last:mb-0">
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[#0F1728]">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-[#3D4F6B]">{children}</em>
          ),
          hr: () => <hr className="border-[#E4E8EF] my-4" />,
          table: ({ children }) => (
            <div className="overflow-x-auto my-4">
              <table className="w-full border-collapse text-[12px]">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#F4F5F7]">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="text-left px-4 py-2 text-[10px] font-semibold text-[#6B7A99] border-b border-[#E4E8EF] uppercase tracking-wide">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-2.5 text-[#3D4F6B] border-b border-[#E4E8EF] leading-relaxed">
              {children}
            </td>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-[#B45309] bg-[#FFFBEB] pl-4 py-2 my-3 text-[12px] text-[#92400E] rounded-r">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-inside space-y-1 mb-3 text-[12px] text-[#3D4F6B]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside space-y-1 mb-3 text-[12px] text-[#3D4F6B]">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed">{children}</li>
          ),
          code: ({ children, className: cls }) => {
            const isBlock = cls?.includes('language-')
            if (isBlock) {
              return (
                <pre className="bg-[#F4F5F7] rounded p-3 text-[11px] font-mono overflow-x-auto my-3 border border-[#E4E8EF]">
                  <code>{children}</code>
                </pre>
              )
            }
            return (
              <code className="bg-[#F4F5F7] text-[#0057D9] px-1 py-0.5 rounded text-[11px] font-mono">
                {children}
              </code>
            )
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}

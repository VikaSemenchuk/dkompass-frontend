'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ExternalLink, FileText, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ServiceNode, ServiceStatus } from './serviceData';
import { getServiceDocuments, SERVICE_STATUS_STYLES } from './servicePresentation';

interface ServiceDetailsOverlayProps {
  categoryTitle: string;
  categoryDocuments?: readonly string[];
  isMobile: boolean;
  node: ServiceNode | null;
  status: ServiceStatus | null;
  onClose: () => void;
  onToggleCompleted: (node: ServiceNode) => void;
}

export function ServiceDetailsOverlay({
  categoryTitle,
  categoryDocuments,
  isMobile,
  node,
  status,
  onClose,
  onToggleCompleted,
}: ServiceDetailsOverlayProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (node) closeButtonRef.current?.focus();
  }, [node, isMobile]);

  return (
    <AnimatePresence>
      {node && status && (
        <motion.div
          key={isMobile ? 'mobile-service-details' : 'desktop-service-details'}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:justify-end md:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
        >
          <button
            type="button"
            aria-label="Close service details"
            onClick={onClose}
            className="absolute inset-0 bg-black/20 backdrop-blur-[2px]"
          />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-details-title"
            initial={
              prefersReducedMotion
                ? false
                : isMobile
                  ? { y: '100%' }
                  : { x: '100%' }
            }
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : isMobile
                  ? { y: '100%' }
                  : { x: '100%' }
            }
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            className={
              isMobile
                ? 'relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-lg border border-black bg-white text-black'
                : 'relative z-10 flex max-h-[min(82vh,720px)] w-full max-w-[360px] flex-col overflow-hidden rounded-lg border border-black bg-white text-black'
            }
          >
            {isMobile && (
              <div className="flex justify-center pt-3" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-black" />
              </div>
            )}

            <header className="flex items-start justify-between gap-4 border-b border-black px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black bg-white text-black">
                  <node.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold uppercase tracking-[0.16em] text-black">
                    {categoryTitle}
                  </p>
                  <p className="mt-1 text-sm text-black">Service details</p>
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close service details"
                onClick={onClose}
                className="shrink-0 rounded-lg border border-black bg-white p-2 text-black transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {node.kind === 'service' && (
                <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${SERVICE_STATUS_STYLES[status].badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${SERVICE_STATUS_STYLES[status].icon.split(' ')[0]}`} />
                  {SERVICE_STATUS_STYLES[status].label}
                </span>
              )}
              <h2 id="service-details-title" className={`${node.kind === 'service' ? 'mt-4' : ''} text-xl font-semibold leading-tight tracking-[-0.03em] text-black`}>
                {node.title}
              </h2>
              {node.details && (
                <p className="mt-3 text-base leading-relaxed text-black">{node.details}</p>
              )}

              {node.onlineLinks && node.onlineLinks.length > 0 && (
                <div className="mt-5 space-y-2">
                  {node.onlineLinks.map((link) => (
                    <a
                      key={link.uri}
                      href={link.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-black bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                    >
                      <span className="truncate">{link.title}</span>
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}

              {getServiceDocuments(node, categoryDocuments).length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-black">
                    <FileText className="h-4 w-4 text-black" aria-hidden="true" />
                    Erforderliche Unterlagen
                  </h3>
                  <ul className="space-y-2.5">
                    {getServiceDocuments(node, categoryDocuments).map((document) => (
                      <li key={document} className="flex items-start gap-2.5 text-sm leading-relaxed text-black">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-black" aria-hidden="true" />
                        {document}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {node.extraSections && node.extraSections.length > 0 && (
                <div className="mt-6 space-y-4 border-t border-neutral-200 pt-5">
                  {node.extraSections.map((section) => (
                    <div key={section.title}>
                      <h3 className="text-sm font-semibold text-black">{section.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-neutral-800">{section.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {node.intentExamples && node.intentExamples.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-2.5 text-sm font-semibold text-black">Typische Fragen</h3>
                  <ul className="space-y-2">
                    {node.intentExamples.map((example) => (
                      <li key={example} className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-black">
                        „{example}“
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {node.kind === 'service' && (
              <footer className="border-t border-black px-5 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={() => onToggleCompleted(node)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    status === 'completed'
                      ? 'border border-black bg-white text-emerald-700 hover:bg-emerald-50'
                      : 'border border-black bg-white text-sky-700 hover:bg-sky-50'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {status === 'completed' ? 'Mark as not completed' : 'Mark as completed'}
                </button>
              </footer>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  getListManuscriptDraftsQueryKey,
  useCreateManuscriptDraft,
  useDeleteManuscriptDraft,
  useGenerateManuscript,
  useListManuscriptDrafts,
  type ManuscriptDraft,
  type ManuscriptGenerationInput,
  type SavedManuscriptDraft,
} from '@workspace/api-client-react';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { AlertCircle, ArrowDownToLine, BookOpenText, Check, Clipboard, FileText, Loader2, Save, ShieldCheck, Sparkles, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_SOURCE_CHARS = 100_000;
const JOURNAL_STYLES = ['IMRaD', 'Narrative review', 'Case study', 'Custom'] as const;

const formSchema = z.object({
  sourceTitle: z.string().trim().max(300, 'Keep the title under 300 characters.').optional().default(''),
  sourceText: z.string().trim().min(100, 'Add at least 100 characters of source text.').max(MAX_SOURCE_CHARS, 'Source text must be 100,000 characters or fewer.'),
  targetPages: z.coerce.number().int().min(1, 'Choose at least 1 page.').max(12, 'Choose no more than 12 pages.'),
  journalStyle: z.enum(JOURNAL_STYLES),
  discipline: z.string().trim().max(200, 'Keep the discipline under 200 characters.').optional().default(''),
  journalName: z.string().trim().max(300, 'Keep the journal name under 300 characters.').optional().default(''),
  additionalInstructions: z.string().trim().max(2000, 'Keep instructions under 2,000 characters.').optional().default(''),
});

type FormValues = z.infer<typeof formSchema>;
type SavedDraft = SavedManuscriptDraft;
type DisplayDraft = SavedDraft & { localOnly: boolean };

const initialValues: FormValues = {
  sourceTitle: '',
  sourceText: '',
  targetPages: 6,
  journalStyle: 'IMRaD',
  discipline: '',
  journalName: '',
  additionalInstructions: '',
};

function makeStorageKey(userId: string) {
  return `afri-scholar:manuscript-drafts:${encodeURIComponent(userId)}`;
}

function getUserDraftsQueryKey(userId: string) {
  return [...getListManuscriptDraftsQueryKey(), userId];
}

function readSavedDrafts(key: string): SavedDraft[] {
  try {
    const value = window.localStorage.getItem(key);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is SavedDraft =>
      !!item &&
      typeof item === 'object' &&
      'id' in item && typeof item.id === 'string' &&
      'title' in item && typeof item.title === 'string' &&
      'savedAt' in item && typeof item.savedAt === 'string' && !Number.isNaN(Date.parse(item.savedAt)) &&
      'draft' in item && isManuscriptDraft(item.draft),
    ) : [];
  } catch {
    return [];
  }
}

function isManuscriptDraft(value: unknown): value is ManuscriptDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Record<string, unknown>;
  return typeof draft.title === 'string' &&
    typeof draft.abstract === 'string' &&
    Array.isArray(draft.keywords) && draft.keywords.every((item) => typeof item === 'string') &&
    typeof draft.manuscript === 'string' &&
    typeof draft.wordCount === 'number' && Number.isInteger(draft.wordCount) &&
    typeof draft.estimatedPages === 'number' && Number.isInteger(draft.estimatedPages) &&
    Array.isArray(draft.editorialNotes) && draft.editorialNotes.every((item) => typeof item === 'string');
}

function formatError(error: unknown) {
  const typed = error as { data?: { error?: string; message?: string }; message?: string } | null;
  return typed?.data?.error || typed?.data?.message || typed?.message || 'The manuscript could not be generated. Please try again.';
}

async function extractText(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'txt' || extension === 'md' || extension === 'markdown' || file.type === 'text/plain' || file.type === 'text/markdown') {
    return file.text();
  }
  if (extension === 'docx' || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value;
  }
  if (extension === 'pdf' || file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages: string[] = [];
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
      const page = await pdf.getPage(pageNo);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
    }
    return pages.join('\n\n');
  }
  throw new Error('Choose a PDF, DOCX, TXT, or Markdown file.');
}

export default function ManuscriptStudio() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const [localDrafts, setLocalDrafts] = useState<SavedDraft[]>([]);
  const [loadedStorageKey, setLoadedStorageKey] = useState('');
  const [draft, setDraft] = useState<ManuscriptDraft | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [isMigratingDrafts, setIsMigratingDrafts] = useState(false);
  const [migrationAttempt, setMigrationAttempt] = useState(0);
  const [fileError, setFileError] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [copyState, setCopyState] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mutation = useGenerateManuscript();
  const savedDraftsQuery = useListManuscriptDrafts({
    query: {
      enabled: Boolean(userId),
      queryKey: getUserDraftsQueryKey(userId ?? 'signed-out'),
    },
  });
  const createSavedDraft = useCreateManuscriptDraft();
  const deleteSavedDraft = useDeleteManuscriptDraft();
  const storageKey = userId ? makeStorageKey(userId) : '';
  const activeUserId = userId ?? null;
  const activeUserIdRef = useRef<string | null>(activeUserId);
  activeUserIdRef.current = activeUserId;
  const migrationUserRef = useRef<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: 'onSubmit',
  });
  const sourceText = form.watch('sourceText') || '';

  useEffect(() => {
    setLocalDrafts(storageKey ? readSavedDrafts(storageKey) : []);
    setLoadedStorageKey(storageKey);
    setDraft(null);
    setDraftLabel('');
    setSavedMessage('');
    setIsMigratingDrafts(false);
    migrationUserRef.current = null;
    form.reset(initialValues);
  }, [storageKey, form]);

  useEffect(() => {
    if (
      !userId ||
      loadedStorageKey !== storageKey ||
      !savedDraftsQuery.isSuccess ||
      migrationUserRef.current === userId
    ) return;

    const previousDrafts = readSavedDrafts(storageKey);
    if (!previousDrafts.length) {
      migrationUserRef.current = userId;
      return;
    }

    const migrationUserId = userId;
    const existingIds = new Set((savedDraftsQuery.data ?? []).map((item) => item.id));
    migrationUserRef.current = migrationUserId;
    setIsMigratingDrafts(true);

    void (async () => {
      try {
        for (const item of previousDrafts) {
          if (activeUserIdRef.current !== migrationUserId) return;
          if (existingIds.has(item.id)) continue;
          await createSavedDraft.mutateAsync({
            data: {
              id: item.id,
              title: item.title,
              draft: item.draft,
              savedAt: item.savedAt,
            },
          });
          existingIds.add(item.id);
        }

        if (activeUserIdRef.current !== migrationUserId) return;
        window.localStorage.removeItem(storageKey);
        setLocalDrafts([]);
        setSavedMessage('Your existing drafts are now synced to AfriScholar.');
        await queryClient.invalidateQueries({ queryKey: getUserDraftsQueryKey(migrationUserId) });
      } catch {
        if (activeUserIdRef.current === migrationUserId) {
          migrationUserRef.current = null;
          setSavedMessage('Older drafts could not sync yet. They remain saved on this device.');
        }
      } finally {
        if (activeUserIdRef.current === migrationUserId) setIsMigratingDrafts(false);
      }
    })();
  }, [
    userId,
    storageKey,
    loadedStorageKey,
    savedDraftsQuery.isSuccess,
    savedDraftsQuery.data,
    createSavedDraft.mutateAsync,
    queryClient,
    migrationAttempt,
  ]);

  const remoteDrafts = userId ? savedDraftsQuery.data ?? [] : [];
  const remoteIds = new Set(remoteDrafts.map((item) => item.id));
  const savedDrafts: DisplayDraft[] = [
    ...remoteDrafts.map((item) => ({ ...item, localOnly: false })),
    ...localDrafts.filter((item) => !remoteIds.has(item.id)).map((item) => ({ ...item, localOnly: true })),
  ];

  const submit = (values: FormValues) => {
    setSavedMessage('');
    const submittingUserId = activeUserIdRef.current;
    mutation.mutate(
      { data: values as ManuscriptGenerationInput },
      {
        onSuccess: (result: ManuscriptDraft) => {
          if (!submittingUserId || activeUserIdRef.current !== submittingUserId) return;
          setDraft(result);
          setDraftLabel((values.sourceTitle || '').trim());
        },
      },
    );
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setFileError('');
    if (file.size > MAX_FILE_BYTES) {
      setFileError('That file is larger than 30 MB. Choose a smaller document.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setIsExtracting(true);
    try {
      const text = await extractText(file);
      if (!text.trim()) {
        setFileError('No selectable text was found. Scanned PDFs need OCR before import.');
        return;
      }
      if (text.length > MAX_SOURCE_CHARS) {
        setFileError('The extracted text is over 100,000 characters. Shorten the document before importing.');
        return;
      }
      form.setValue('sourceText', text, { shouldDirty: true, shouldValidate: true });
      if (!form.getValues('sourceTitle')) {
        form.setValue('sourceTitle', file.name.replace(/\.[^.]+$/, ''), { shouldDirty: true });
      }
      setFileError('');
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'This file could not be read. Try another supported document.');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const saveDraft = () => {
    const savingUserId = activeUserIdRef.current;
    if (!draft || !savingUserId) return;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      savedAt: new Date().toISOString(),
      title: draft.title || draftLabel || 'Untitled manuscript',
      draft,
    };
    createSavedDraft.mutate(
      { data: entry },
      {
        onSuccess: async () => {
          if (activeUserIdRef.current !== savingUserId) return;
          await queryClient.invalidateQueries({ queryKey: getUserDraftsQueryKey(savingUserId) });
          setSavedMessage('Saved to your AfriScholar account. It will be available on your other devices.');
        },
        onError: () => {
          if (activeUserIdRef.current !== savingUserId || !storageKey) return;
          try {
            const next = [entry, ...readSavedDrafts(storageKey)];
            window.localStorage.setItem(storageKey, JSON.stringify(next));
            migrationUserRef.current = null;
            setLocalDrafts(next);
            setSavedMessage('AfriScholar could not sync this draft. A local copy was saved on this device.');
          } catch {
            setSavedMessage('The draft could not be saved. Check your connection and browser storage.');
          }
        },
      },
    );
  };

  const removeDraft = (item: DisplayDraft) => {
    const deletingUserId = activeUserIdRef.current;
    if (!deletingUserId) return;
    if (item.localOnly) {
      const next = localDrafts.filter((draftItem) => draftItem.id !== item.id);
      try {
        if (storageKey) window.localStorage.setItem(storageKey, JSON.stringify(next));
        setLocalDrafts(next);
        setSavedMessage('Local-only draft removed from this device.');
      } catch {
        setSavedMessage('This browser could not update its saved drafts.');
      }
      return;
    }
    deleteSavedDraft.mutate(
      { id: item.id },
      {
        onSuccess: async () => {
          if (activeUserIdRef.current !== deletingUserId) return;
          await queryClient.invalidateQueries({ queryKey: getUserDraftsQueryKey(deletingUserId) });
          setSavedMessage('Draft deleted from your AfriScholar account.');
        },
        onError: () => {
          if (activeUserIdRef.current === deletingUserId) {
            setSavedMessage('The draft could not be deleted. Please try again.');
          }
        },
      },
    );
  };

  const copyManuscript = async () => {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(`${draft.title}\n\nAbstract\n${draft.abstract}\n\nKeywords\n${draft.keywords.join(', ')}\n\n${draft.manuscript}`);
      setCopyState(true);
      window.setTimeout(() => setCopyState(false), 1800);
    } catch {
      setSavedMessage('Clipboard access is unavailable in this browser.');
    }
  };

  const updateDraft = (change: Partial<ManuscriptDraft>) => {
    setDraft((current) => {
      if (!current) return current;
      const next = { ...current, ...change };
      const wordCount = [
        next.title,
        next.abstract,
        next.keywords.join(' '),
        next.manuscript,
      ].join(' ').trim().split(/\s+/).filter(Boolean).length;
      return {
        ...next,
        wordCount,
        estimatedPages: Math.max(1, Math.ceil(wordCount / 250)),
      };
    });
  };

  const exportManuscript = () => {
    if (!draft) return;
    const text = `${draft.title}\n\nABSTRACT\n${draft.abstract}\n\nKEYWORDS\n${draft.keywords.join(', ')}\n\nMANUSCRIPT\n${draft.manuscript}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(draft.title || 'manuscript-draft').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'manuscript-draft'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-[100dvh]">
      <div className="adire-band h-1" />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 md:px-8 md:pt-12">
        <header className="rise mb-8 border-b border-border/80 pb-7 md:mb-10">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-chart-3">
            <BookOpenText className="h-4 w-4" />
            <span>Research to publication</span>
            <span className="text-border">/</span>
            <span>Manuscript studio</span>
          </div>
          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1 className="font-display text-4xl font-semibold leading-[1.03] tracking-tight md:text-6xl">Your thesis has another life.</h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
                Shape completed research into a journal manuscript draft, then review every section with your scholarly judgement.
              </p>
            </div>
            <div className="flex w-fit items-center gap-2 rounded-full border border-chart-4/30 bg-chart-4/10 px-3.5 py-2 text-xs text-foreground">
              <ShieldCheck className="h-4 w-4 text-chart-4" />
              Source files stay in your browser; extracted text is sent through the protected AI service.
            </div>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              ['01', 'Bring your completed thesis'],
              ['02', 'Set the journal direction'],
              ['03', 'Review before you submit'],
            ].map(([number, label]) => (
              <div key={number} className="flex items-center gap-3 border-l-2 border-accent/70 pl-3" data-testid={`step-${number}`}>
                <span className="font-mono text-xs text-chart-3">{number}</span>
                <span className="text-sm font-medium">{label}</span>
              </div>
            ))}
          </div>
        </header>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.03fr)_minmax(390px,0.97fr)]">
          <section aria-labelledby="source-heading" className="space-y-5">
            <Card className="overflow-hidden border-primary/15 shadow-sm">
              <CardHeader className="border-b bg-secondary/35 px-5 py-5 md:px-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-chart-3">Start with the source</div>
                    <CardTitle id="source-heading" className="font-display mt-1 text-2xl">Manuscript brief</CardTitle>
                    <CardDescription className="mt-1">A focused brief helps preserve the contribution of your research.</CardDescription>
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/15 bg-card text-primary">
                    <FileText className="h-5 w-5" />
                  </span>
                </div>
              </CardHeader>
              <CardContent className="px-5 py-6 md:px-7">
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(submit)} className="space-y-5" data-testid="form-manuscript-brief">
                    <FormField control={form.control} name="sourceTitle" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Thesis or dissertation title</FormLabel>
                        <FormControl><Input {...field} maxLength={300} placeholder="The title of your completed research" data-testid="input-source-title" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <FormLabel htmlFor="source-text">Source text <span className="text-destructive">*</span></FormLabel>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.docx,.txt,.md,.markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                          className="sr-only"
                          onChange={(event) => void handleFile(event.target.files?.[0])}
                          data-testid="input-source-file"
                          aria-label="Import a PDF, DOCX, TXT, or Markdown file"
                        />
                        <Button type="button" variant="outline" size="sm" className="h-8 gap-2 rounded-full" onClick={() => fileInputRef.current?.click()} disabled={isExtracting} data-testid="button-import-file">
                          {isExtracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {isExtracting ? 'Extracting text' : 'Import document'}
                        </Button>
                      </div>
                      <FormField control={form.control} name="sourceText" render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Textarea
                              id="source-text"
                              {...field}
                              maxLength={MAX_SOURCE_CHARS}
                              rows={10}
                              placeholder="Paste the thesis text or import a document. Include the sections that best represent your research question, methods, findings, and contribution."
                              className="min-h-[220px] resize-y leading-relaxed"
                              data-testid="textarea-source-text"
                            />
                          </FormControl>
                          <div className="flex flex-col justify-between gap-1 text-xs text-muted-foreground sm:flex-row">
                            <FormDescription>At least 100 characters. Do not include material you do not have permission to use.</FormDescription>
                            <span data-testid="text-source-character-count" className={sourceText.length > MAX_SOURCE_CHARS ? 'text-destructive' : ''}>{sourceText.length.toLocaleString()} / 100,000</span>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <p className="text-xs leading-relaxed text-muted-foreground">PDF, DOCX, TXT, or Markdown · up to 30 MB. Text is extracted in this browser. Scanned PDFs require OCR. File bytes are not uploaded or saved.</p>
                      {fileError && <div role="alert" data-testid="status-import-error" className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{fileError}</div>}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField control={form.control} name="journalStyle" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Manuscript structure</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl><SelectTrigger data-testid="select-journal-style"><SelectValue placeholder="Choose a structure" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="IMRaD">IMRaD — research article</SelectItem>
                              <SelectItem value="Narrative review">Narrative review</SelectItem>
                              <SelectItem value="Case study">Case study</SelectItem>
                              <SelectItem value="Custom">Custom structure</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="targetPages" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Target length</FormLabel>
                          <Select onValueChange={(value) => field.onChange(Number(value))} value={String(field.value)}>
                            <FormControl><SelectTrigger data-testid="select-target-pages"><SelectValue placeholder="Select pages" /></SelectTrigger></FormControl>
                            <SelectContent>{Array.from({ length: 12 }, (_, index) => index + 1).map((pages) => <SelectItem key={pages} value={String(pages)}>{pages} {pages === 1 ? 'page' : 'pages'}</SelectItem>)}</SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField control={form.control} name="discipline" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Discipline</FormLabel>
                          <FormControl><Input {...field} maxLength={200} placeholder="e.g. public health, history" data-testid="input-discipline" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="journalName" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Target journal <span className="font-normal text-muted-foreground">optional</span></FormLabel>
                          <FormControl><Input {...field} maxLength={300} placeholder="Name of journal, if selected" data-testid="input-journal-name" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <FormField control={form.control} name="additionalInstructions" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Guidance for the draft <span className="font-normal text-muted-foreground">optional</span></FormLabel>
                        <FormControl><Textarea {...field} rows={3} maxLength={2000} placeholder="For example: foreground the regional implications, or retain the terminology used in the field." data-testid="textarea-additional-instructions" /></FormControl>
                        <FormDescription>Up to 2,000 characters. Review all generated content for accuracy and appropriate attribution.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )} />

                    {mutation.isError && (
                      <div role="alert" data-testid="status-generation-error" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div><p className="font-medium">Generation did not complete.</p><p className="mt-0.5">{formatError(mutation.error)}</p></div>
                      </div>
                    )}

                    <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">The generated text is a starting point, not a substitute for scholarly review or journal guidance.</p>
                      <Button type="submit" disabled={mutation.isPending || isExtracting} className="shrink-0 gap-2" data-testid="button-generate-manuscript">
                        {mutation.isPending ? <><Loader2 className="h-4 w-4 animate-spin" />Preparing your draft</> : <><Sparkles className="h-4 w-4" />Generate draft</>}
                      </Button>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>

            <Card className="border-dashed bg-card/70" data-testid="section-saved-drafts">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="font-display text-xl">Saved to AfriScholar</CardTitle>
                    <CardDescription className="mt-1">Saved drafts sync with your signed-in account and are available on your other devices.</CardDescription>
                  </div>
                  <Save className="mt-1 h-4 w-4 shrink-0 text-chart-3" />
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {!userId ? (
                  <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground" data-testid="status-user-required">Sign in to save and sync drafts.</p>
                ) : loadedStorageKey !== storageKey ? (
                  <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground" role="status">Loading this account’s drafts…</p>
                ) : savedDraftsQuery.isLoading && savedDrafts.length === 0 ? (
                  <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground" role="status">Loading drafts from your AfriScholar account…</p>
                ) : savedDrafts.length === 0 ? (
                  <div className="rounded-md border border-dashed px-4 py-5 text-center" data-testid="empty-saved-drafts">
                    <p className="text-sm font-medium">No saved drafts yet</p>
                    <p className="mt-1 text-xs text-muted-foreground">Generate a manuscript and save it to your account for later review on any device.</p>
                  </div>
                ) : (
                  <ul className="divide-y" data-testid="list-saved-drafts">
                    {savedDrafts.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-3" data-testid={`saved-draft-${item.id}`}>
                        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setDraft(item.draft); setDraftLabel(item.title); setSavedMessage('Saved draft opened.'); }} data-testid={`button-open-saved-draft-${item.id}`}>
                          <span className="block truncate text-sm font-medium hover:text-primary">{item.title}</span>
                          <span className="mt-1 block font-mono text-[10px] text-muted-foreground">{new Date(item.savedAt).toLocaleString()}{item.localOnly ? ' · local copy awaiting sync' : ''}</span>
                        </button>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${item.title}`} disabled={deleteSavedDraft.isPending} onClick={() => removeDraft(item)} data-testid={`button-delete-saved-draft-${item.id}`}><Trash2 className="h-4 w-4" /></Button>
                      </li>
                    ))}
                  </ul>
                )}
                {savedDraftsQuery.isError && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">
                    <span>AfriScholar could not load your synced drafts. Any local copies remain available here.</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => void savedDraftsQuery.refetch()}>Retry</Button>
                  </div>
                )}
                {isMigratingDrafts && <p role="status" className="mt-3 text-xs text-muted-foreground">Syncing drafts saved earlier in this browser…</p>}
                {savedMessage && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p role="status" data-testid="status-draft-save" className="text-xs text-chart-4">{savedMessage}</p>
                    {savedMessage.includes('could not sync') && (
                      <Button type="button" variant="outline" size="sm" onClick={() => setMigrationAttempt((attempt) => attempt + 1)}>Retry sync</Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="draft-heading" className="xl:sticky xl:top-24">
            <Card className="overflow-hidden border-primary/20 shadow-sm">
              <CardHeader className="border-b bg-primary/[0.035] px-5 py-5 md:px-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-chart-3">Working draft</div>
                    <CardTitle id="draft-heading" className="font-display mt-1 text-2xl">Review with care</CardTitle>
                    <CardDescription className="mt-1">Generated material remains yours to assess, revise, and cite responsibly.</CardDescription>
                  </div>
                  {draft && <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" className="gap-2" onClick={copyManuscript} data-testid="button-copy-manuscript">
                      {copyState ? <Check className="h-4 w-4" /> : <Clipboard className="h-4 w-4" />}{copyState ? 'Copied' : 'Copy text'}
                    </Button>
                    <Button type="button" variant="outline" size="sm" className="gap-2" onClick={exportManuscript} data-testid="button-export-manuscript">
                      <ArrowDownToLine className="h-4 w-4" />Export .txt
                    </Button>
                  </div>}
                </div>
              </CardHeader>
              <CardContent className="px-5 py-6 md:px-7">
                {mutation.isPending ? (
                  <div className="space-y-5" aria-live="polite" data-testid="loading-manuscript-draft">
                    <div className="flex items-center gap-3 rounded-lg border bg-secondary/30 p-4">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      <div><p className="text-sm font-medium">Working through your source</p><p className="text-xs text-muted-foreground">This can take a little while. Keep this page open.</p></div>
                    </div>
                    <div className="space-y-3"><div className="h-7 w-4/5 animate-pulse rounded bg-muted" /><div className="h-3 w-full animate-pulse rounded bg-muted" /><div className="h-3 w-11/12 animate-pulse rounded bg-muted" /><div className="h-3 w-2/3 animate-pulse rounded bg-muted" /></div>
                    <div className="space-y-3 border-t pt-5"><div className="h-4 w-28 animate-pulse rounded bg-muted" /><div className="h-3 w-full animate-pulse rounded bg-muted" /><div className="h-3 w-5/6 animate-pulse rounded bg-muted" /></div>
                  </div>
                ) : draft ? (
                  <div className="space-y-6" data-testid="manuscript-draft">
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-[10px] text-secondary-foreground" data-testid="text-draft-word-count">{draft.wordCount.toLocaleString()} words</span>
                      <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-[10px] text-secondary-foreground" data-testid="text-draft-estimated-pages">About {draft.estimatedPages} pages</span>
                      <span className="rounded-full border border-chart-4/25 bg-chart-4/10 px-2.5 py-1 font-mono text-[10px] text-chart-4" data-testid="status-review-required">Review required</span>
                    </div>
                    <article className="space-y-5">
                      <section>
                        <label htmlFor="draft-title" className="font-mono text-[10px] uppercase tracking-[0.16em] text-chart-3">Article title</label>
                        <Input id="draft-title" value={draft.title} onChange={(event) => updateDraft({ title: event.target.value })} className="mt-2 h-auto border-0 bg-transparent px-0 font-display text-2xl font-semibold leading-tight shadow-none focus-visible:ring-1 md:text-3xl" data-testid="input-draft-title" />
                      </section>
                      <section>
                        <label htmlFor="draft-abstract" className="font-mono text-[10px] uppercase tracking-[0.16em] text-chart-3">Abstract</label>
                        <Textarea id="draft-abstract" value={draft.abstract} onChange={(event) => updateDraft({ abstract: event.target.value })} rows={6} className="mt-2 resize-y leading-7" data-testid="textarea-draft-abstract" />
                      </section>
                      <section>
                        <label htmlFor="draft-keywords" className="font-mono text-[10px] uppercase tracking-[0.16em] text-chart-3">Keywords, comma separated</label>
                        <Input id="draft-keywords" value={draft.keywords.join(', ')} onChange={(event) => updateDraft({ keywords: event.target.value.split(',').map((keyword) => keyword.trim()).filter(Boolean) })} className="mt-2" data-testid="input-draft-keywords" />
                        <div className="mt-2 flex flex-wrap gap-1.5" data-testid="list-draft-keywords">
                          {draft.keywords.map((keyword: string, index: number) => <span key={`${keyword}-${index}`} className="rounded-full border bg-background/70 px-2.5 py-1 text-xs" data-testid={`keyword-${index}`}>{keyword}</span>)}
                        </div>
                      </section>
                      <section className="border-t pt-5">
                        <label htmlFor="draft-manuscript" className="font-mono text-[10px] uppercase tracking-[0.16em] text-chart-3">Manuscript</label>
                        <Textarea id="draft-manuscript" value={draft.manuscript} onChange={(event) => updateDraft({ manuscript: event.target.value })} className="mt-3 min-h-[420px] resize-y bg-background/70 font-serif text-sm leading-7" data-testid="textarea-draft-manuscript" />
                      </section>
                    </article>
                    <section className="rounded-lg border border-accent/35 bg-accent/10 p-4" data-testid="section-editorial-notes">
                      <h3 className="font-display text-lg">Editorial review notes</h3>
                      {draft.editorialNotes.length ? (
                        <ul className="mt-2 space-y-2">
                          {draft.editorialNotes.map((note: string, index: number) => <li key={`${index}-${note}`} className="flex gap-2 text-sm leading-relaxed"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chart-3" /><span data-testid={`text-editorial-note-${index}`}>{note}</span></li>)}
                        </ul>
                      ) : <p className="mt-2 text-sm text-muted-foreground">No editorial notes were returned. Review the full manuscript against your source and target journal.</p>}
                    </section>
                    <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs leading-relaxed text-muted-foreground">Not yet submitted or peer reviewed. Verify claims, references, authorship, and journal requirements.</p>
                      <Button type="button" variant="outline" className="shrink-0 gap-2" disabled={!userId || createSavedDraft.isPending} onClick={saveDraft} data-testid="button-save-draft">
                        {createSavedDraft.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {createSavedDraft.isPending ? 'Saving to AfriScholar' : 'Save to AfriScholar'}
                      </Button>
                    </div>
                  </div>
                ) : mutation.isError ? (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center" data-testid="error-manuscript-draft">
                    <AlertCircle className="mx-auto h-6 w-6 text-destructive" />
                    <h3 className="font-display mt-3 text-xl">A draft is not ready yet</h3>
                    <p className="mt-2 text-sm text-muted-foreground">{formatError(mutation.error)}</p>
                    <Button type="button" variant="outline" className="mt-5 gap-2" onClick={form.handleSubmit(submit)} data-testid="button-retry-generation"><Sparkles className="h-4 w-4" />Try again</Button>
                  </div>
                ) : (
                  <div className="relative overflow-hidden rounded-xl border border-dashed bg-card/60 px-6 py-12 text-center" data-testid="empty-manuscript-draft">
                    <div className="adire-dots pointer-events-none absolute inset-0 opacity-[0.16]" />
                    <div className="relative mx-auto grid h-14 w-14 place-items-center rounded-full border border-primary/20 bg-secondary text-primary"><FileText className="h-6 w-6" /></div>
                    <h3 className="font-display relative mt-5 text-2xl">A careful first draft starts here.</h3>
                    <p className="relative mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">Add your thesis text and publication direction. Your manuscript will appear here for close review.</p>
                    <div className="relative mt-6 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-2 text-xs text-muted-foreground">
                      <ShieldCheck className="h-4 w-4 text-chart-4" />Generated drafts are saved to your account only when you choose to save them.
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { Drawer } from 'vaul';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAddLead, useAiEnrichLead, useCategories, useTags } from '../api/queries';
import { Plus, X, Tag, Sparkles, Loader2, ClipboardPaste, Bookmark, Check } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const addLeadSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  headline: z.string().optional(),
  summary: z.string().optional(),
  phone: z.string().optional(),
  personalEmail: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  location: z.string().optional(),
  company: z.string().optional(),
  jobTitle: z.string().optional(),
  linkedinUrl: z.string().optional(),
  notes: z.string().optional(),
});

type AddLeadForm = z.infer<typeof addLeadSchema>;

export default function QuickAddSheet() {
  const location = useLocation();
  const isCollaborator = location.pathname.startsWith('/collaborators');
  const recordType = isCollaborator ? 'COLLABORATOR' : 'LEAD';
  const [open, setOpen] = useState(false);
  const [duplicateError, setDuplicateError] = useState<{ message: string; leadId: string } | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  
  const { register, handleSubmit, reset, setValue, getValues, formState: { errors, isSubmitting } } = useForm<AddLeadForm>({
    resolver: zodResolver(addLeadSchema),
  });

  const addLead = useAddLead();
  const aiEnrich = useAiEnrichLead();
  const { data: categoryGroups } = useCategories(recordType);
  const { data: availableTags } = useTags();

  // Tags state
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');

  // AI Auto-Fill state
  const [aiLinkedinInput, setAiLinkedinInput] = useState('');
  const [aiPhoneInput, setAiPhoneInput] = useState('');
  const [aiNameHint, setAiNameHint] = useState('');
  const [aiProfileText, setAiProfileText] = useState('');
  const [showPasteText, setShowPasteText] = useState(false);
  const [showBookmarklet, setShowBookmarklet] = useState(false);
  const [bookmarkletCopied, setBookmarkletCopied] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const resetAllState = useCallback(() => {
    reset();
    setDuplicateError(null);
    setSelectedTags([]);
    setNewTagInput('');
    setSelectedCategoryIds([]);
    setAiLinkedinInput('');
    setAiPhoneInput('');
    setAiNameHint('');
    setAiProfileText('');
    setShowPasteText(false);
    setAiStatus(null);
  }, [reset]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      resetAllState();
    }
  };

  const runAiEnrich = useCallback(async (override?: { linkedinUrl?: string; phone?: string; nameHint?: string; profileText?: string }) => {
    const linkedinUrl = (override?.linkedinUrl ?? aiLinkedinInput).trim();
    const phone = (override?.phone ?? aiPhoneInput ?? getValues('phone') ?? '').trim();
    const nameHint = (override?.nameHint ?? aiNameHint).trim();
    const profileText = (override?.profileText ?? aiProfileText).trim();

    if (!linkedinUrl && !profileText && !nameHint) {
      setAiStatus({ type: 'error', message: 'Enter a LinkedIn URL/ID or paste profile text first.' });
      return;
    }

    setAiStatus(null);
    try {
      const res = await aiEnrich.mutateAsync({
        linkedinUrl: linkedinUrl || undefined,
        phone: phone || undefined,
        nameHint: nameHint || undefined,
        profileText: profileText || undefined,
        recordType,
        saveImmediately: false,
      });

      const ex = res.extracted;
      if (ex.name) setValue('name', ex.name, { shouldValidate: true });
      if (ex.phone || phone) setValue('phone', ex.phone || phone);
      if (ex.personalEmail) setValue('personalEmail', ex.personalEmail);
      if (ex.headline) setValue('headline', ex.headline);
      if (ex.summary) setValue('summary', ex.summary);
      if (ex.city) setValue('city', ex.city);
      if (ex.state) setValue('state', ex.state);
      if (ex.country) setValue('country', ex.country);
      if (ex.location) setValue('location', ex.location);
      if (ex.company) setValue('company', ex.company);
      if (ex.jobTitle) setValue('jobTitle', ex.jobTitle);
      if (ex.linkedinUrl) setValue('linkedinUrl', ex.linkedinUrl);
      if (ex.notes) setValue('notes', ex.notes);

      if (Array.isArray(ex.tagNames) && ex.tagNames.length > 0) {
        setSelectedTags(prev => {
          const merged = [...prev];
          ex.tagNames!.forEach(t => {
            if (t && !merged.some(m => m.toLowerCase() === t.toLowerCase())) {
              merged.push(t);
            }
          });
          return merged;
        });
      }

      const methodLabel =
        res.sourceMethod === 'PROFILE_TEXT_AI'
          ? 'Profile Text + Gemini AI'
          : res.sourceMethod === 'APIFY_PLUS_AI'
          ? 'Apify + Gemini AI'
          : 'Gemini + Google Search';

      setAiStatus({
        type: 'success',
        message: `Auto-filled via ${methodLabel}. Review fields and click Save Lead.`,
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'AI enrichment failed. Check GEMINI_API_KEY on backend.';
      setAiStatus({ type: 'error', message: msg });
    }
  }, [aiEnrich, aiLinkedinInput, aiNameHint, aiPhoneInput, aiProfileText, getValues, recordType, setValue]);

  // Support 1-click Bookmarklet redirect (?aiLinkedin=...&aiText=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const aiUrl = params.get('aiLinkedin');
    const aiText = params.get('aiText');
    if (aiUrl || aiText) {
      setOpen(true);
      resetAllState();
      if (aiUrl) setAiLinkedinInput(aiUrl);
      if (aiText) {
        setAiProfileText(aiText);
        setShowPasteText(true);
      }
      // Clean query params from URL
      params.delete('aiLinkedin');
      params.delete('aiText');
      const nextSearch = params.toString();
      const nextPath = location.pathname + (nextSearch ? `?${nextSearch}` : '');
      window.history.replaceState({}, '', nextPath);

      void runAiEnrich({
        linkedinUrl: aiUrl || undefined,
        profileText: aiText || undefined,
      });
    }
  }, [location.pathname, location.search, resetAllState, runAiEnrich]);

  const bookmarkletCode = `javascript:(()=>{const u=location.href;const t=(document.body.innerText||'').slice(0,8000);window.open('${typeof window !== 'undefined' ? window.location.origin : ''}/leads?aiLinkedin='+encodeURIComponent(u)+'&aiText='+encodeURIComponent(t),'_blank');})();`;

  const handleCopyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletCode);
      setBookmarkletCopied(true);
      setTimeout(() => setBookmarkletCopied(false), 2000);
    } catch {
      alert('Copy failed — you can copy it manually from the box.');
    }
  };

  const handleAddTag = (tagToAdd: string) => {
    const trimmed = tagToAdd.trim().replace(/^#+/, '');
    if (!trimmed) return;
    if (!selectedTags.some(t => t.toLowerCase() === trimmed.toLowerCase())) {
      setSelectedTags(prev => [...prev, trimmed]);
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setSelectedTags(prev => prev.filter(t => t.toLowerCase() !== tagToRemove.toLowerCase()));
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddTag(newTagInput);
    }
  };

  const toggleCategory = (group: any, id: number) => {
    setSelectedCategoryIds(prev => {
      const groupValueIds = group.values?.map((v: any) => Number(v.id)) || [];
      const nextIds = prev.filter(cId => !groupValueIds.includes(cId));
      if (prev.includes(id)) return nextIds;
      return [...nextIds, id];
    });
  };

  const onSubmit = async (data: AddLeadForm) => {
    setDuplicateError(null);
    try {
      const payload: any = {
        ...data,
        recordType,
        categoryIds: selectedCategoryIds
      };

      if (selectedTags.length > 0) {
        payload.tagNames = selectedTags;
        const matchingIds = availableTags
          ?.filter(t => selectedTags.some(st => st.toLowerCase() === t.name.toLowerCase()))
          .map(t => t.id) || [];
        if (matchingIds.length > 0) {
          payload.tagIds = matchingIds;
        }
      }

      await addLead.mutateAsync(payload);
      setOpen(false);
    } catch (error: any) {
      if (error.response?.status === 409) {
        setDuplicateError({
          message: `This ${isCollaborator ? 'collaborator' : 'lead'} already exists!`,
          leadId: error.response.data.existingLeadId || '123',
        });
      }
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={handleOpenChange}>
      <Drawer.Trigger asChild>
        <button className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 md:bottom-8 md:right-8 w-14 h-14 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-xl hover:bg-blue-700 active:scale-95 transition-all z-40 touch-manipulation">
          <Plus className="w-6 h-6" />
        </button>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Drawer.Content className="bg-white dark:bg-zinc-900 flex flex-col rounded-t-[10px] h-[90vh] mt-24 fixed bottom-0 left-0 right-0 z-50 outline-none">
          <div className="p-4 bg-white dark:bg-zinc-900 rounded-t-[10px] flex-1 overflow-y-auto hide-scrollbar">
            <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-gray-300 dark:bg-zinc-700 mb-6" />
            <div className="flex justify-between items-center mb-4">
              <Drawer.Title className="font-bold text-xl dark:text-gray-100">Add {isCollaborator ? 'Collaborator' : 'Lead'}</Drawer.Title>
              <Drawer.Close className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full transition">
                <X className="w-5 h-5" />
              </Drawer.Close>
            </div>
            
            {duplicateError && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-md text-sm flex justify-between items-center">
                <span>{duplicateError.message}</span>
                <a href={`/leads/${duplicateError.leadId}`} onClick={() => setOpen(false)} className="underline font-medium">View Lead</a>
              </div>
            )}

            {/* AI Auto-Fill Panel (Option 1 Apify / Option 2 Gemini Search / Option 3 Paste Text + Bookmarklet) */}
            <div className="mb-6 p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-50/80 to-blue-50/50 dark:from-indigo-950/30 dark:to-blue-950/20 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-indigo-800 dark:text-indigo-300 font-semibold text-sm">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>AI Auto-Fill from LinkedIn</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPasteText(v => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md bg-white/80 dark:bg-zinc-800 border border-indigo-200 dark:border-zinc-700 text-indigo-700 dark:text-indigo-300 hover:bg-white transition cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>{showPasteText ? 'Hide Paste Text' : 'Paste Profile Text'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBookmarklet(v => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md bg-white/80 dark:bg-zinc-800 border border-indigo-200 dark:border-zinc-700 text-indigo-700 dark:text-indigo-300 hover:bg-white transition cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>1-Click Bookmarklet</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={aiLinkedinInput}
                  onChange={(e) => setAiLinkedinInput(e.target.value)}
                  placeholder="LinkedIn URL or ID (e.g. luckyabhi)"
                  className="sm:col-span-2 px-2.5 py-1.5 text-sm rounded-md border border-indigo-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="text"
                  value={aiPhoneInput}
                  onChange={(e) => setAiPhoneInput(e.target.value)}
                  placeholder="Mobile No (optional)"
                  className="px-2.5 py-1.5 text-sm rounded-md border border-indigo-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiNameHint}
                  onChange={(e) => setAiNameHint(e.target.value)}
                  placeholder="Name hint (optional, helps Google Search)"
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-md border border-indigo-200/80 dark:border-zinc-700 bg-white dark:bg-zinc-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => runAiEnrich()}
                  disabled={aiEnrich.isPending}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {aiEnrich.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Fetching & Extracting...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Fetch & Fill with AI</span>
                    </>
                  )}
                </button>
              </div>

              {showPasteText && (
                <div>
                  <textarea
                    rows={3}
                    value={aiProfileText}
                    onChange={(e) => setAiProfileText(e.target.value)}
                    placeholder="Optional: Open LinkedIn profile -> Ctrl+A -> Ctrl+C -> Paste here if Google Search misses private details..."
                    className="w-full p-2 text-xs rounded-md border border-indigo-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              )}

              {showBookmarklet && (
                <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-zinc-700 text-xs space-y-2">
                  <p className="text-gray-600 dark:text-gray-300">
                    Save this as a browser bookmark. Whenever you are viewing any LinkedIn profile, click the bookmark to auto-open your ERP and fill all fields with AI:
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={bookmarkletCode}
                      className="flex-1 px-2 py-1 text-[11px] font-mono bg-gray-100 dark:bg-zinc-800 rounded border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300"
                    />
                    <button
                      type="button"
                      onClick={handleCopyBookmarklet}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition cursor-pointer"
                    >
                      {bookmarkletCopied ? <Check className="w-3 h-3" /> : null}
                      <span>{bookmarkletCopied ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {aiStatus && (
                <div
                  className={`text-xs px-2.5 py-1.5 rounded-md ${
                    aiStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                      : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-900'
                  }`}
                >
                  {aiStatus.message}
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pb-6">
              {/* Basic Details */}
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 border-b border-gray-100 dark:border-zinc-800 pb-2">Basic Details</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name <span className="text-red-500">*</span></label>
                  <input {...register('name')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mobile Number</label>
                    <input {...register('phone')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Personal Email</label>
                    <input {...register('personalEmail')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Headline</label>
                    <input {...register('headline')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Summary</label>
                    <textarea {...register('summary')} rows={2} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">City</label>
                    <input {...register('city')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">State</label>
                    <input {...register('state')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Country</label>
                    <input {...register('country')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Location (Raw)</label>
                    <input {...register('location')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                </div>
              </div>

              {/* Professional Info */}
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 border-b border-gray-100 dark:border-zinc-800 pb-2 pt-2">Professional Info</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Company</label>
                    <input {...register('company')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Job Title</label>
                    <input {...register('jobTitle')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">LinkedIn URL</label>
                    <input {...register('linkedinUrl')} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                </div>
              </div>

              {/* Categorization & Notes */}
              <div className="space-y-4 pt-2">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 border-b border-gray-100 dark:border-zinc-800 pb-2">Tags & Categorization</h3>
                
                {/* Tags Section */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-blue-500" />
                    <span>Tags</span>
                    <span className="text-[11px] font-normal text-gray-400 lowercase">(e.g. #Founder, #ISM Alumni)</span>
                  </label>

                  {/* Selected Active Tags */}
                  {selectedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {selectedTags.map(tag => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(tag)}
                            className="hover:text-blue-950 dark:hover:text-white"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Add Tag Input */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-gray-400 text-sm">#</span>
                      <input
                        type="text"
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        placeholder="Add tag (type and hit Enter or comma)..."
                        className="w-full pl-6 pr-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddTag(newTagInput)}
                      disabled={!newTagInput.trim()}
                      className="px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-100 disabled:opacity-40 transition"
                    >
                      Add Tag
                    </button>
                  </div>

                  {/* Existing Tags Suggestions */}
                  {availableTags && availableTags.length > 0 && (
                    <div className="pt-1">
                      <div className="text-[11px] text-gray-400 mb-1">Click to select existing tags:</div>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {availableTags.map(tag => {
                          const isSelected = selectedTags.some(t => t.toLowerCase() === tag.name.toLowerCase());
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => isSelected ? handleRemoveTag(tag.name) : handleAddTag(tag.name)}
                              className={`px-2.5 py-0.5 text-xs font-medium rounded-full border transition-colors ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 dark:bg-zinc-800 dark:text-gray-300 dark:border-zinc-700 dark:hover:bg-zinc-700'
                              }`}
                            >
                              #{tag.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Other Categories (excluding campaign) */}
                <div className="space-y-4">
                  {Array.isArray(categoryGroups) && categoryGroups
                    .filter(group => !group.name.toLowerCase().includes('campaign'))
                    .map(group => (
                    <div key={group.id} className="space-y-2">
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">{group.name}</label>
                      <div className="flex flex-wrap gap-2">
                        {group.values?.map(val => (
                          <button
                            key={val.id}
                            type="button"
                            onClick={() => toggleCategory(group, Number(val.id))}
                            className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                              selectedCategoryIds.includes(Number(val.id))
                                ? 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800'
                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 dark:bg-zinc-800 dark:text-gray-300 dark:border-zinc-700 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {val.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
                  <textarea {...register('notes')} rows={3} className="w-full p-2 rounded-md border border-gray-300 dark:border-zinc-700 bg-transparent dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition disabled:opacity-50 mt-4"
              >
                {isSubmitting ? 'Saving Lead...' : 'Save Lead'}
              </button>
            </form>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

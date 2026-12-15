import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../shared/api/client';
import type { Lead, FollowUp, PaginatedResponse, CategoryGroup, LeadLink, Tag } from '../types';

export const leadsKeys = {
  all: ['leads'] as const,
  lists: () => [...leadsKeys.all, 'list'] as const,
  list: (filters: string) => [...leadsKeys.lists(), { filters }] as const,
  details: () => [...leadsKeys.all, 'detail'] as const,
  detail: (id: string) => [...leadsKeys.details(), id] as const,
  today: () => ['today-dashboard'] as const,
  categories: (type?: string) => type ? ['categories', type] as const : ['categories'] as const,
  tags: () => ['tags'] as const,
};

export const useTags = () => {
  return useQuery({
    queryKey: leadsKeys.tags(),
    queryFn: async () => {
      const { data } = await api.get('/tags');
      const arrayData = Array.isArray(data) ? data : (data?.content || data?.data || []);
      return arrayData as Tag[];
    },
  });
};

export const useCreateTag = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name }: { name: string }) => {
      const { data } = await api.post('/tags', { name });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.tags() });
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};

export const useUpdateTag = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: number | string; name: string }) => {
      const { data } = await api.put(`/tags/${id}`, { name });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.tags() });
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};

export const useDeleteTag = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number | string) => {
      const { data } = await api.delete(`/tags/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.tags() });
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};

export const useCategories = (type: 'LEAD' | 'COLLABORATOR' = 'LEAD') => {
  return useQuery({
    queryKey: leadsKeys.categories(type),
    queryFn: async () => {
      const { data } = await api.get(`/categories?type=${type}`);
      const arrayData = Array.isArray(data) ? data : (data?.content || data?.data || []);
      return arrayData as CategoryGroup[];
    },
  });
};

// MOCK APIs (replace with actual backend paths)

export const useTodayDashboard = () => {
  return useQuery({
    queryKey: leadsKeys.today(),
    queryFn: async () => {
      const { data } = await api.get('/leads/dashboard/today');
      return data as {
        dueToday: FollowUp[];
        overdue: FollowUp[];
        pendingToSend: FollowUp[];
        newThisWeek: Lead[];
      };
    },
  });
};

export const useLeadsList = (filters: any) => {
  return useQuery({
    queryKey: leadsKeys.list(JSON.stringify(filters)),
    queryFn: async () => {
      const { data } = await api.get('/leads', { params: filters });
      return data as PaginatedResponse<Lead>;
    },
  });
};

export const useLeadDetail = (id: string, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: leadsKeys.detail(id),
    queryFn: async () => {
      const { data } = await api.get(`/leads/${id}`);
      return data as Lead;
    },
    enabled: options?.enabled !== undefined ? options.enabled : !!id,
  });
};

export const useAddLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await api.post('/leads', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: leadsKeys.today() });
      queryClient.invalidateQueries({ queryKey: leadsKeys.tags() });
    },
  });
};

export interface AiEnrichLeadPayload {
  linkedinUrl?: string;
  phone?: string;
  nameHint?: string;
  profileText?: string;
  recordType?: string;
  tagNames?: string[];
  saveImmediately?: boolean;
}

export interface AiEnrichLeadResult {
  extracted: {
    name?: string;
    phone?: string;
    personalEmail?: string;
    notes?: string;
    priority?: string;
    jobTitle?: string;
    company?: string;
    linkedinUrl?: string;
    city?: string;
    state?: string;
    country?: string;
    location?: string;
    headline?: string;
    summary?: string;
    tagNames?: string[];
  };
  sourceMethod: 'PROFILE_TEXT_AI' | 'APIFY_PLUS_AI' | 'GEMINI_SEARCH_GROUNDING' | string;
  savedLead?: Lead;
  duplicateLeadId?: number;
  message?: string;
}

export const useAiEnrichLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AiEnrichLeadPayload) => {
      const { data } = await api.post('/leads/ai-enrich', payload);
      return data as AiEnrichLeadResult;
    },
    onSuccess: (data) => {
      if (data?.savedLead) {
        queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
        queryClient.invalidateQueries({ queryKey: leadsKeys.today() });
        queryClient.invalidateQueries({ queryKey: leadsKeys.tags() });
      }
    },
  });
};

export const useUpdateFollowUpStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, newDate }: { id: string; status: string; newDate?: string }) => {
      const { data } = await api.patch(`/follow-ups/${id}`, { status, newDate });
      return data;
    },
    // Optimistic Update for "Today" dashboard
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: leadsKeys.today() });
      const previousData = queryClient.getQueryData(leadsKeys.today());

      if (previousData) {
        queryClient.setQueryData(leadsKeys.today(), (old: any) => {
          // Remove the followup from dueToday/overdue optimisticially
          return {
            ...old,
            dueToday: old.dueToday.filter((f: FollowUp) => f.id !== id),
            overdue: old.overdue.filter((f: FollowUp) => f.id !== id),
          };
        });
      }
      return { previousData };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(leadsKeys.today(), context.previousData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.today() });
    },
  });
};

export const useUpdateLeadCategories = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, categoryIds }: { id: string; categoryIds: (string | number)[] }) => {
      const { data } = await api.put(`/leads/${id}/categories`, categoryIds);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

export const useCreateCategoryGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, type = 'LEAD' }: { name: string, type?: 'LEAD' | 'COLLABORATOR' }) => {
      const { data } = await api.post('/categories', { name, categoryType: type });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKeys.categories() }),
  });
};

export const useUpdateCategoryGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string | number; name: string }) => {
      const { data } = await api.put(`/categories/${id}`, { name });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKeys.categories() }),
  });
};

export const useDeleteCategoryGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | number) => {
      const { data } = await api.delete(`/categories/${id}`);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKeys.categories() }),
  });
};

export const useCreateCategoryValue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ groupId, name }: { groupId: string | number; name: string }) => {
      const { data } = await api.post(`/categories/${groupId}/values`, { name });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKeys.categories() }),
  });
};

export const useUpdateCategoryValue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ valueId, name }: { valueId: string | number; name: string }) => {
      const { data } = await api.put(`/categories/values/${valueId}`, { name });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKeys.categories() }),
  });
};

export const useDeleteCategoryValue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (valueId: string | number) => {
      const { data } = await api.delete(`/categories/values/${valueId}`);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKeys.categories() }),
  });
};
import type { LeadLog } from '../types';

export const actionKeys = {
  all: ['actions'] as const,
  today: () => [...actionKeys.all, 'today'] as const,
  byDate: (date: string) => [...actionKeys.all, 'date', date] as const,
  byRange: (from: string, to: string) => [...actionKeys.all, 'range', from, to] as const,
};

export const logKeys = {
  all: ['lead-logs'] as const,
  byLead: (leadId: string) => [...logKeys.all, leadId] as const,
};

// --- LOG QUERIES & MUTATIONS ---

export const useLeadLogs = (leadId: string) => {
  return useQuery({
    queryKey: logKeys.byLead(leadId),
    queryFn: async () => {
      const { data } = await api.get(`/leads/${leadId}/logs`);
      return (Array.isArray(data) ? data : (data?.content || data?.data || [])) as LeadLog[];
    },
    enabled: !!leadId,
  });
};

export const useCreateLeadLog = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, log }: { leadId: string | number; log: Partial<LeadLog> }) => {
      const { data } = await api.post(`/leads/${leadId}/logs`, log);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: logKeys.byLead(variables.leadId.toString()) });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

export const useUpdateLeadLog = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ logId, log }: { logId: string | number; log: Partial<LeadLog> }) => {
      const { data } = await api.put(`/leads/logs/${logId}`, log);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: logKeys.all });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

export const useDeleteLeadLog = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (logId: string | number) => {
      const { data } = await api.delete(`/leads/logs/${logId}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: logKeys.all });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

export const useCompleteLogAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (logId: string | number) => {
      const { data } = await api.patch(`/leads/logs/${logId}/complete`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: logKeys.all });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

export const useCancelLogAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (logId: string | number) => {
      const { data } = await api.patch(`/leads/logs/${logId}/cancel`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: logKeys.all });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

// --- ACTIONS AGENDA QUERIES ---

export const useActionsToday = () => {
  return useQuery({
    queryKey: actionKeys.today(),
    queryFn: async () => {
      const { data } = await api.get('/actions/today');
      return (Array.isArray(data) ? data : (data?.content || data?.data || [])) as LeadLog[];
    },
  });
};

export const useActionsByDate = (date: string) => {
  return useQuery({
    queryKey: actionKeys.byDate(date),
    queryFn: async () => {
      const { data } = await api.get(`/actions?date=${date}`);
      return (Array.isArray(data) ? data : (data?.content || data?.data || [])) as LeadLog[];
    },
    enabled: !!date,
  });
};

export const useActionsByRange = (from: string, to: string) => {
  return useQuery({
    queryKey: actionKeys.byRange(from, to),
    queryFn: async () => {
      const { data } = await api.get(`/actions/range?from=${from}&to=${to}`);
      return (Array.isArray(data) ? data : (data?.content || data?.data || [])) as LeadLog[];
    },
    enabled: !!from && !!to,
  });
};
export const useUpdateLeadDetail = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, lead }: { id: string | number; lead: Partial<Lead> }) => {
      const { data } = await api.put(`/leads/${id}`, lead);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.detail(variables.id.toString()) });
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: leadsKeys.tags() });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
    },
  });
};

export const useLeadLinks = (leadId: string | number) => {
  return useQuery({
    queryKey: ["leads", "links", leadId],
    queryFn: async () => {
      const { data } = await api.get<LeadLink[]>(`/leads/${leadId}/links`);
      return data;
    },
    enabled: !!leadId,
  });
};

export const useCreateLeadLink = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, link }: { leadId: string | number; link: Partial<LeadLink> }) => {
      const { data } = await api.post(`/leads/${leadId}/links`, link);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["leads", "links", variables.leadId] });
    },
  });
};

export const useUpdateLeadLink = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ linkId, link }: { linkId: string | number; link: Partial<LeadLink> }) => {
      const { data } = await api.put(`/leads/links/${linkId}`, link);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads", "links"] });
    },
  });
};

export const useDeleteLeadLink = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (linkId: string | number) => {
      await api.delete(`/leads/links/${linkId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads", "links"] });
    },
  });
};


export const useDeleteLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/leads/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};

export const useBulkUpdateLeadCategories = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      leads,
      categoryIdsToApply,
      mode = 'merge',
      groupValueIdsToReplace = [],
    }: {
      leads: Lead[];
      categoryIdsToApply: number[];
      mode?: 'merge' | 'replace_group';
      groupValueIdsToReplace?: number[];
    }) => {
      const results = await Promise.allSettled(
        leads.map(async (lead) => {
          const currentIds = (lead.categories || []).map((c) => Number(c.id));
          let nextIds: number[];

          if (mode === 'replace_group' && groupValueIdsToReplace.length > 0) {
            nextIds = currentIds.filter((id) => !groupValueIdsToReplace.includes(id));
            categoryIdsToApply.forEach((id) => {
              if (!nextIds.includes(id)) nextIds.push(id);
            });
          } else {
            nextIds = [...currentIds];
            categoryIdsToApply.forEach((id) => {
              if (!nextIds.includes(id)) nextIds.push(id);
            });
          }

          return api.put(`/leads/${lead.id}/categories`, nextIds);
        })
      );
      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};

export const useBulkCreateLeadLogs = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      leadIds,
      log,
    }: {
      leadIds: (string | number)[];
      log: Partial<LeadLog>;
    }) => {
      const results = await Promise.allSettled(
        leadIds.map((id) => api.post(`/leads/${id}/logs`, log))
      );
      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: logKeys.all });
      queryClient.invalidateQueries({ queryKey: actionKeys.all });
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};

export const useBulkDeleteLeads = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (leadIds: (string | number)[]) => {
      const results = await Promise.allSettled(
        leadIds.map((id) => api.delete(`/leads/${id}`))
      );
      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });
};



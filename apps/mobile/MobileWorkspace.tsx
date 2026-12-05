import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {
  activeAppearance,
  display,
  loadSchoolAppearance,
  request,
  tenantPath,
  tenantQueryPath,
  toMinor,
  workspaceTheme,
  type Membership,
  type Row,
  type SchoolAppearance,
} from '../../packages/shared/api';
import {NotificationPreferences} from './NotificationPreferences';
import {StudentReport} from './StudentReport';
import {TeacherHomework} from './TeacherHomework';
import {MobileModuleScreen} from './MobileModuleScreen';
import {MobileAssistantTools} from './MobileAssistantTools';
import {MobileAuditTools} from './MobileAuditTools';
import {MobileDirectory} from './MobileDirectory';
import {MobileFinanceTools} from './MobileFinanceTools';
import {MobileAcademicTools} from './MobileAcademicTools';
import {MobileCommunityTools} from './MobileCommunityTools';
import {MobileReleaseTools} from './MobileReleaseTools';
import {MobileAppearance} from './MobileAppearance';
import {mobileForms, moduleLabel, mobileNavigation, navigationGroups, referenceResources, resourcePath, shouldLoadList, tenantActionPath} from './mobileModules';

type Props = {
  base: string;
  token: string;
  onSignOut: () => void;
};

function nice(value: string): string {
  return value.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
}

function valueRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter(row => row && typeof row === 'object' && !Array.isArray(row)) as Row[] : [];
}

function MobileButton({label, onPress, disabled = false, secondary = false}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}
  >
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

function PortalOverview({data, onSelect}: {data: Row; onSelect: (key: string) => void}) {
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>My school portal</Text>
    {Object.entries(data).filter(([key]) => key !== 'role').map(([key, value]) => {
      const count = Array.isArray(value) ? value.length : undefined;
      return <Pressable key={key} accessibilityRole="button" onPress={() => onSelect(key)} style={styles.portalRow}>
        <View style={{flex: 1}}>
          <Text style={styles.portalTitle}>{nice(key)}</Text>
          <Text style={styles.muted}>{count === undefined ? display(key, value) : `${count} record${count === 1 ? '' : 's'}`}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>;
    })}
  </View>;
}

function PortalList({name, value}: {name: string; value: unknown}) {
  const rows = valueRows(value);
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>{nice(name)}</Text>
    {!rows.length ? <Text style={styles.muted}>{Array.isArray(value) ? 'No records yet.' : display(name, value)}</Text> : rows.map((row, index) =>
      <View key={String(row.id ?? index)} style={styles.record}>
        {Object.entries(row).map(([field, item]) => <View key={field} style={styles.recordField}>
          <Text style={styles.recordLabel}>{nice(field)}</Text>
          <Text selectable style={styles.recordValue}>{display(field, item)}</Text>
        </View>)}
      </View>
    )}
  </View>;
}

export function MobileWorkspace({base, token, onSignOut}: Props) {
  const [members, setMembers] = useState<Membership[]>([]);
  const [tenant, setTenant] = useState('');
  const [operator, setOperator] = useState(false);
  const [platform, setPlatform] = useState(false);
  const [page, setPage] = useState('portal');
  const [data, setData] = useState<unknown>(null);
  const [portalCache, setPortalCache] = useState<{tenant:string;row:Row}|null>(null);
  const pendingSave=useRef<AbortController|null>(null);
  useEffect(()=>()=>pendingSave.current?.abort(),[]);
  const [references, setReferences] = useState<Record<string, Row[]>>({});
  const [directoryAccess, setDirectoryAccess] = useState<string[]>([]);
  const [brands, setBrands] = useState<SchoolAppearance[]>([]);
  const [brandSchool, setBrandSchool] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [moduleSearch, setModuleSearch] = useState('');
  const [portalSection, setPortalSection] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [membershipLoaded,setMembershipLoaded]=useState(false);
  const [membershipRevision,setMembershipRevision]=useState(0);
  const [listLoading,setListLoading]=useState(false);
  const [referencesLoading,setReferencesLoading]=useState(false);
  const [portalError,setPortalError]=useState('');
  const [appearanceError,setAppearanceError]=useState('');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const role = members.find(member => member.id === tenant)?.role;
  const isAdmin = role === 'ADMIN';
  const membership = members.find(member => member.id === tenant);
  const theme = workspaceTheme(activeAppearance(brands, brandSchool)?.accent);
  const accent = theme.accent;
  const navigation = useMemo(() => mobileNavigation(role, directoryAccess, platform), [role, directoryAccess, platform]);
  const searchableGroups = navigationGroups.map(group => ({
    ...group,
    items: group.items.filter(item => navigation.includes(item) && (!moduleSearch.trim() || `${item} ${moduleLabel(item)} ${group.name}`.toLowerCase().includes(moduleSearch.trim().toLowerCase()))),
  })).filter(group => group.items.length > 0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);setMembershipLoaded(false);setError('');
    request<Membership[]>(base, token, '/me/memberships', 'GET', undefined, controller.signal)
      .then(nextMembers => {
        if (controller.signal.aborted) return;
        setMembers(nextMembers);setMembershipLoaded(true);
        if (nextMembers.length) {
          const initial = nextMembers[0];
          setTenant(initial.id);
          setPage(initial.role === 'ADMIN' ? 'dashboard' : 'portal');
        } else {
          setTenant('');
          setPage('portal');
        }
      })
      .catch(reason => {
        if (!controller.signal.aborted) setError(String(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    request<{platformOperator: boolean}>(base, token, '/me/capabilities', 'GET', undefined, controller.signal)
      .then(capabilities => {
        if (!controller.signal.aborted) setOperator(capabilities.platformOperator);
      })
      .catch(reason => {
        if (!controller.signal.aborted) setError(String(reason));
      });
    return () => controller.abort();
  }, [base, token,membershipRevision]);

  useEffect(() => {
    setDirectoryAccess([]);
    if (!tenant || platform || role !== 'TEACHER') {
      setDirectoryAccess([]);
      return;
    }
    const controller = new AbortController();
    request<string[]>(base, token, tenantPath(tenant, 'directory/capabilities'), 'GET', undefined, controller.signal)
      .then(result => {if (!controller.signal.aborted) setDirectoryAccess(result)})
      .catch(reason => {if (!controller.signal.aborted) setError(String(reason))});
    return () => controller.abort();
  }, [base, token, tenant, platform, role, revision]);

  useEffect(() => {
    setBrands([]);setAppearanceError('');
    if (!tenant || platform) return;
    const controller = new AbortController();
    loadSchoolAppearance(base, token, tenant, isAdmin, controller.signal)
      .then(result => {if (!controller.signal.aborted) setBrands(result.rows)})
      .catch(reason => {if (!controller.signal.aborted){setBrands([]);setAppearanceError(String(reason));}});
    return () => controller.abort();
  }, [base, token, tenant, platform, isAdmin, revision]);

  useEffect(()=>{
    setPortalCache(null);setPortalError('');
    if(!tenant||platform||role!=='TEACHER')return;
    const c=new AbortController();request<Row>(base,token,tenantPath(tenant,'portal'),'GET',undefined,c.signal).then(row=>{if(!c.signal.aborted&&row.role==='TEACHER')setPortalCache({tenant,row})}).catch(e=>{if(!c.signal.aborted)setPortalError(String(e))});return()=>c.abort();
  },[base,token,tenant,platform,role,revision]);
  const listEnabled = shouldLoadList(page, role, platform);
  useEffect(() => {
    setData(null);
    setError('');
    setListLoading(false);
    if (!listEnabled || (!tenant && !platform)) return;
    setListLoading(true);
    const controller = new AbortController();
    const path = platform
      ? page === 'platform-plans' ? '/platform/plan-versions' : '/platform/metrics'
      : page === 'students' || page === 'staff'
        ? tenantQueryPath(tenant, `directory/${page}`, {offset: '0', limit: '50'})
        : tenantPath(tenant, resourcePath(page));
    request<unknown>(base, token, path, 'GET', undefined, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setData(result);

        }
      })
      .catch(reason => {if (!controller.signal.aborted) setError(String(reason))}).finally(()=>{if(!controller.signal.aborted)setListLoading(false)});
    return () => controller.abort();
  }, [base, token, tenant, page, platform, revision, listEnabled]);

  useEffect(() => {
    setReferences({});setReferencesLoading(false);
    const spec = mobileForms[page];
    if (!tenant || platform || !spec || (['students', 'staff'].includes(page) && !isAdmin)) return;
    const keys = spec.fields.filter(field => referenceResources[field]);
    if (!keys.length) return;
    setReferencesLoading(true);
    const controller = new AbortController();
    async function loadReferences() {
      try {
        if (role !== 'ADMIN') {
          const portal = await request<Row>(base, token, tenantPath(tenant, 'portal'), 'GET', undefined, controller.signal);
          const values = await Promise.all(keys.map(async field => {
            const resource = referenceResources[field];
            const rows = field === 'submissionId'
              ? await request<Row[]>(base, token, tenantPath(tenant, resourcePath('homework-submissions')), 'GET', undefined, controller.signal)
              : valueRows(portal[field === 'studentId' && role === 'STUDENT' ? 'children' : resource.replace(/-/g,'_')]);
            return [field, rows] as const;
          }));
          if (!controller.signal.aborted) setReferences(Object.fromEntries(values));
        } else {
          const values = await Promise.all(keys.map(async field => {
            const rows = await request<Row[]>(base, token, tenantPath(tenant, resourcePath(referenceResources[field])), 'GET', undefined, controller.signal);
            return [field, field === 'teacherSubject' ? rows.filter(row => row.role === 'TEACHER' && row.active) : rows] as const;
          }));
          if (!controller.signal.aborted) setReferences(Object.fromEntries(values));
        }
      } catch (reason) {
        if (!controller.signal.aborted) setError(String(reason));
      }finally{if(!controller.signal.aborted)setReferencesLoading(false)}
    }
    void loadReferences();
    return () => controller.abort();
  }, [base, token, tenant, page, platform, role, isAdmin, revision]);

  async function save(values: Row) {
    if (busy||pendingSave.current||referencesLoading||!navigation.includes(page)) return;
    const controller=new AbortController();pendingSave.current=controller;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const body: Row = {...values};
      if (body.importKind) {
        body.kind = body.importKind;
        delete body.importKind;
      }
      if (body.amount) body.amount = toMinor(String(body.amount));
      if (page === 'payroll-approve') body.status = 'APPROVED';
      if (page === 'payroll-paid') body.status = 'PAID';
      const path = platform
        ? page === 'platform-plans' ? '/platform/plan-versions'
          : page === 'platform-assign-plan' ? `/platform/tenants/${encodeURIComponent(String(body.tenantId))}/plan-assignments`
            : page === 'platform-create' ? '/platform/tenants'
              : `/platform/tenants/${encodeURIComponent(String(body.tenantId))}/status`
        : tenantPath(tenant, tenantActionPath(page, tenant, body));
      const method = mobileForms[page]?.method;
      if (!method) throw new Error('This module does not support that action.');
      const result = await request<Row>(base, token, path, method, body,controller.signal);
      if(controller.signal.aborted)return;
      setMessage(page === 'import-preview' ? JSON.stringify(result) : `Saved successfully${result.id ? ` · ${String(result.id)}` : ''}`);
      setRevision(value => value + 1);
    } catch (reason) {
      if(!controller.signal.aborted)setError(String(reason)+' — Check existing records before retrying.');
    } finally {
      if(pendingSave.current===controller)pendingSave.current=null;
      if(!controller.signal.aborted)setBusy(false);
    }
  }

  function navigate(next: string) {
    if (busy || !navigation.includes(next)) return;
    setPage(next);
    setPortalSection('');
    setMessage('');
    setError('');
    setData(null);setReferences({});
    setMenuOpen(false);
    setModuleSearch('');
  }

  function switchTenant(nextTenant: string) {
    if(busy||pendingSave.current)return;
    setBrands([]);setBrandSchool('');setReferences({});setDirectoryAccess([]);setMenuOpen(false);setModuleSearch('');
    setPlatform(false);
    setTenant(nextTenant);
    setPage(members.find(member => member.id === nextTenant)?.role === 'ADMIN' ? 'dashboard' : 'portal');
    setPortalSection('');
    setMessage('');
    setError('');
    setData(null);
    setPortalCache(null);
    setRevision(value => value + 1);
  }

  const portal = page === 'portal' && data && typeof data === 'object' && !Array.isArray(data) ? data as Row : null;
  const portalChildren = valueRows(portal?.children);
  const pageTitle = portalSection ? nice(portalSection) : page === 'dashboard' ? 'Dashboard' : nice(page);
  const dedicatedPage = ['ai-assistant', 'operations-assistant', 'audit', 'accounting', 'fee-billing', 'front-office', 'school-engagement', 'student-lifecycle', 'student-credentials', 'question-bank', 'question-papers', 'release-controls', 'students', 'staff','school-branding'].includes(page);
  const academicPage = page === 'student-lifecycle' || page === 'student-credentials' || page === 'question-bank' || page === 'question-papers' ? page : null;

  return <ScrollView contentContainerStyle={[styles.container, {backgroundColor: theme.canvas}]} keyboardShouldPersistTaps="handled">
    <View style={[styles.hero, {backgroundColor: theme.sidebar}]}>
      <View style={[styles.logo, {backgroundColor: theme.secondary}]}><Text style={styles.logoText}>{activeAppearance(brands, brandSchool)?.initials || 'E'}</Text></View>
      <View style={{flex: 1}}>
        <Text style={styles.brand}>{activeAppearance(brands, brandSchool)?.display_name || 'EduSphere'}</Text>
        <Text style={styles.subtitle}>{membership?.name || 'School workspace'}{role ? ` · ${role}` : ''}</Text>
      </View>
    </View>

    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
    {loading ? <Text style={styles.muted}>Loading your workspace…</Text> : null}
    {!loading&&!membershipLoaded&&<MobileButton label="Retry school access" onPress={()=>setMembershipRevision(n=>n+1)}/>}
    {listLoading&&<Text style={styles.muted}>Loading records from server…</Text>}
    {appearanceError&&<Text style={styles.muted}>School appearance unavailable. Refresh to retry.</Text>}

    <View style={styles.topActions}>
      {members.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow: 0}}>
        {members.map(member => <MobileButton key={member.id} label={`${member.name} · ${member.role} · ${member.id.slice(0,8)}${tenant === member.id && !platform ? ' ✓' : ''}`} secondary={tenant !== member.id || platform} disabled={busy} onPress={() => switchTenant(member.id)}/>)}
      </ScrollView> : null}
      {operator ? <MobileButton label={platform ? 'School workspace' : 'Platform workspace'} secondary disabled={busy} onPress={() => {
        setBrands([]);setBrandSchool('');setReferences({});setPortalCache(null);setDirectoryAccess([]);setPortalSection('');setMessage('');
        setPlatform(value => !value);
        setPage(platform ? (isAdmin ? 'dashboard' : 'portal') : 'platform-metrics');
        setData(null);
        setError('');
        setRevision(value => value + 1);
      }}/> : null}
      {brands.length>1&&!platform?<View style={styles.card}><Text style={styles.cardTitle}>School appearance</Text>{brands.map(b=><MobileButton key={b.school_id} label={b.display_name+(activeAppearance(brands,brandSchool)?.school_id===b.school_id?' ✓':'')} secondary disabled={busy} onPress={()=>setBrandSchool(b.school_id)}/>)}</View>:null}
      <MobileButton label="Refresh workspace" disabled={busy} secondary onPress={()=>setRevision(n=>n+1)}/>
      <MobileButton label={menuOpen ? 'Close modules' : 'Browse modules'} secondary onPress={() => setMenuOpen(value => !value)}/>
      <MobileButton label="Sign out" secondary onPress={onSignOut}/>
    </View>

    {menuOpen ? <View style={styles.card}>
      <Text style={styles.cardTitle}>Modules</Text>
      <TextInput accessibilityLabel="Search modules" placeholder="Search modules" value={moduleSearch} onChangeText={setModuleSearch} style={styles.input}/>
      {searchableGroups.map(group => <View key={group.name} style={styles.group}>
        <Text style={styles.groupTitle}>{group.name}</Text>
        <View style={styles.moduleGrid}>
          {group.items.map(item => <MobileButton key={item} label={moduleLabel(item)} secondary onPress={() => navigate(item)}/>)}
        </View>
      </View>)}
      {!searchableGroups.length ? <Text style={styles.muted}>No matching modules.</Text> : null}
    </View> : null}

    {!tenant && !platform && !loading && membershipLoaded ? <View style={styles.card}><Text style={styles.cardTitle}>No school membership</Text><Text style={styles.muted}>Ask your school administrator to grant access.</Text></View> : null}

    {page === 'portal' && portal && !portalSection
      ? <PortalOverview data={portal} onSelect={setPortalSection}/>
      : null}
    {page === 'portal' && portalSection && portal
      ? <View>
          <MobileButton label="‹ Portal overview" secondary onPress={() => setPortalSection('')}/>
          <PortalList name={portalSection} value={portal[portalSection]}/>
          {portalSection === 'results' && ['PARENT', 'STUDENT'].includes(String(portal.role))
            ? <StudentReport accent={accent} base={base} token={token} tenant={tenant} children={portalChildren}/>
            : null}
        </View>
      : null}

    {page==='school-branding'&&tenant&&isAdmin&&!platform&&<MobileAppearance key={tenant} base={base} token={token} tenant={tenant} onSaved={()=>setRevision(n=>n+1)}/>}
    {page === 'notifications' && tenant ? <NotificationPreferences key={tenant} base={base} token={token} tenant={tenant}/> : null}
    {page === 'audit' && tenant ? <MobileAuditTools key={tenant} base={base} token={token} tenant={tenant}/> : null}
    {(page === 'students' || page === 'staff') && tenant ? <MobileDirectory
      key={`${tenant}:${page}`}
      base={base}
      token={token}
      tenant={tenant}
      resource={page}
      revision={revision}
    /> : null}
    {(page === 'students' || page === 'staff') && isAdmin ? <MobileModuleScreen
      key={tenant+':'+page}
      page={page}
      data={null}
      busy={busy||referencesLoading}
      references={references}
      onSave={save}
      onRefresh={() => setRevision(value => value + 1)}
      showData={false}
    /> : null}
    {page === 'ai-assistant' && tenant ? <MobileAssistantTools
      key={`${tenant}:${page}`}
      page="ai-assistant"
      base={base}
      token={token}
      tenant={tenant}
      role={role || ''}
      nav={navigation}
      onNavigate={navigate}
    /> : page === 'operations-assistant' && tenant ? <MobileAssistantTools
      key={`${tenant}:${page}`}
      page="operations-assistant"
      base={base}
      token={token}
      tenant={tenant}
      role={role || ''}
      nav={navigation}
      onNavigate={navigate}
    /> : null}
    {(page === 'fee-billing' || page === 'accounting') && tenant ? <MobileFinanceTools
      key={`${tenant}:${page}`}
      page={page}
      base={base}
      token={token}
      tenant={tenant}
    /> : null}
    {academicPage && tenant ? <MobileAcademicTools
      key={`${tenant}:${page}`}
      page={academicPage}
      base={base}
      token={token}
      tenant={tenant}
      admin={isAdmin}
    /> : null}
    {(page === 'front-office' || page === 'school-engagement') && tenant ? <MobileCommunityTools
      key={`${tenant}:${page}`}
      page={page}
      base={base}
      token={token}
      tenant={tenant}
      role={role || ''}
    /> : null}
    {page === 'release-controls' ? <MobileReleaseTools
      key={`${tenant}:${platform}:${role}`}
      base={base}
      token={token}
      tenant={tenant}
      role={role || ''}
      platform={platform}
    /> : null}
    {['homework','homework-feedback'].includes(page)&&role==='TEACHER'&&!portalCache&&<View style={styles.card}><Text>{portalError||'Loading assigned classes and submissions…'}</Text><MobileButton label="Refresh teacher records" secondary onPress={()=>setRevision(n=>n+1)}/></View>}
    {['homework', 'homework-feedback'].includes(page) && role === 'TEACHER' && portalCache?.tenant===tenant
      ? <TeacherHomework
          key={`${tenant}:${page}:${revision}`}
          accent={accent}
          base={base}
          token={token}
          tenant={tenant}
          mode={page === 'homework' ? 'publish' : 'feedback'}
          portal={portalCache.row}
          disabled={busy}
          onSaved={() => setRevision(value => value + 1)}
        />
      : null}

    {page === 'dashboard' && data && typeof data === 'object' && !Array.isArray(data)
      ? <View style={styles.card}>
          <Text style={styles.cardTitle}>School overview</Text>
          {Object.entries(data as Row).map(([key, value]) => <View key={key} style={styles.metric}>
            <Text style={styles.recordLabel}>{nice(key)}</Text>
            <Text style={styles.metricValue}>{display(key, value)}</Text>
          </View>)}
        </View>
      : null}

    {!dedicatedPage && !(page === 'portal' && portal) && !(page === 'homework' && role === 'TEACHER') && !(page === 'homework-feedback' && role === 'TEACHER') && page !== 'dashboard'
      ? <MobileModuleScreen
          key={tenant+':'+platform+':'+page}
          page={portalSection ? 'portal' : page}
          data={data}
          busy={busy||referencesLoading||listLoading}
          references={references}
          onSave={save}
          onRefresh={() => setRevision(value => value + 1)}
        />
      : null}

  </ScrollView>;
}

const styles = {
  container: {padding: 18, paddingTop: 54, flexGrow: 1},
  hero: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, marginBottom: 14, padding: 16, borderRadius: 16},
  logo: {width: 46, height: 46, borderRadius: 13, alignItems: 'center' as const, justifyContent: 'center' as const},
  logoText: {fontSize: 17, fontWeight: '700' as const, color: 'white'},
  brand: {fontSize: 22, fontWeight: '700' as const, color: 'white'},
  subtitle: {fontSize: 12, color: '#edf2ff', marginTop: 3},
  topActions: {gap: 5, marginBottom: 9},
  button: {backgroundColor: '#3155a6', padding: 11, borderRadius: 9, marginVertical: 3, alignItems: 'center' as const, justifyContent: 'center' as const},
  buttonText: {color: 'white', fontWeight: '600' as const, textTransform: 'capitalize' as const},
  secondaryButton: {backgroundColor: 'white', borderWidth: 1, borderColor: '#cdd5e0'},
  secondaryText: {color: '#263850'},
  disabled: {opacity: 0.5},
  card: {backgroundColor: 'white', borderRadius: 14, padding: 16, marginVertical: 8, borderWidth: 1, borderColor: '#dde4ee'},
  cardTitle: {fontSize: 18, fontWeight: '700' as const, marginBottom: 10, color: '#18253a'},
  input: {borderWidth: 1, borderColor: '#aab8ca', borderRadius: 8, padding: 10, color: '#18253a', backgroundColor: 'white', minHeight: 42, marginVertical: 6},
  error: {color: '#812519', backgroundColor: '#ffe9e7', padding: 12, borderRadius: 9, marginVertical: 6},
  message: {color: '#165c3a', backgroundColor: '#e8f6ef', padding: 12, borderRadius: 9, marginVertical: 6},
  muted: {color: '#52647a', fontSize: 13},
  help: {color: '#52647a', fontSize: 12, marginVertical: 7},
  portalRow: {flexDirection: 'row' as const, alignItems: 'center' as const, borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 12, gap: 10},
  portalTitle: {fontSize: 15, fontWeight: '600' as const, color: '#18253a', textTransform: 'capitalize' as const},
  chevron: {fontSize: 25, color: '#3155a6'},
  record: {borderTopWidth: 1, borderTopColor: '#e5eaf0', paddingVertical: 9, gap: 5},
  recordField: {paddingVertical: 2},
  recordLabel: {color: '#52647a', fontSize: 11, fontWeight: '600' as const},
  recordValue: {color: '#18253a', fontSize: 14, marginTop: 2},
  metric: {paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#e5eaf0'},
  metricValue: {fontSize: 18, fontWeight: '700' as const, color: '#18253a', marginTop: 3},
  group: {marginTop: 12},
  groupTitle: {color: '#52647a', fontSize: 12, textTransform: 'uppercase' as const, fontWeight: '700' as const, marginBottom: 6},
  moduleGrid: {gap: 4},
};

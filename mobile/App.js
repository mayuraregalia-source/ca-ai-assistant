import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api, setToken } from './src/api';

const C = {
  bg: '#FAF7F4',
  card: '#FFFFFF',
  burgundy: '#5C111D',
  burgundyDark: '#4A0E17',
  gold: '#C58B3B',
  ink: '#1F191A',
  muted: '#786F6D',
  rule: '#EAE4DD',
  okBg: '#DCFCE7',
  ok: '#15803D',
  warnBg: '#FEF3C7',
  warn: '#B45309',
  errBg: '#FEE2E2',
  err: '#B91C1C',
};

const inr = (n) => '₹ ' + Number(n || 0).toLocaleString('en-IN');

export default function App() {
  const [user, setUser] = useState(null);

  const signOut = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      {!user ? (
        <LoginScreen onSignIn={(token, u) => { setToken(token); setUser(u); }} />
      ) : user.role === 'client' ? (
        <ClientApp user={user} onSignOut={signOut} />
      ) : (
        <AdminApp user={user} onSignOut={signOut} />
      )}
    </SafeAreaView>
  );
}

function LoginScreen({ onSignIn }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const r = mode === 'login'
        ? await api.login(email.trim(), password)
        : await api.register({ name, company, email: email.trim(), password });
      onSignIn(r.token, r.user);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  return (
    <ScrollView contentContainerStyle={s.loginWrap}>
      <View style={s.loginCard}>
        <View style={s.brandRow}>
          <View style={s.crest}><Text style={s.crestTxt}>RSR</Text></View>
          <View>
            <Text style={s.brandTitle}>RSR Technologies</Text>
            <Text style={s.muted}>CA Client Support & Practice Management</Text>
          </View>
        </View>
        <Text style={s.h1}>{mode === 'login' ? 'Sign in' : 'Create client account'}</Text>
        {mode === 'register' && (
          <>
            <TextInput style={s.input} placeholder="Full name" value={name} onChangeText={setName} />
            <TextInput style={s.input} placeholder="Company" value={company} onChangeText={setCompany} />
          </>
        )}
        <TextInput style={s.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={s.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
        {!!error && <Text style={s.err}>{error}</Text>}
        <TouchableOpacity style={s.btnPrimary} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnPrimaryTxt}>{mode === 'login' ? 'Sign in' : 'Create account'}</Text>}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'register' : 'login')}>
          <Text style={s.link}>{mode === 'login' ? 'New client? Create an account' : 'Have an account? Sign in'}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Header({ title, user, onSignOut }) {
  return (
    <View style={s.header}>
      <View>
        <Text style={s.headerTitle}>{title}</Text>
        <Text style={s.headerSub}>{user.name} · {user.role}</Text>
      </View>
      <TouchableOpacity style={s.btnOut} onPress={onSignOut}>
        <Text style={s.btnOutTxt}>Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}

function Tabs({ items, active, setActive }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabBar} contentContainerStyle={s.tabBarInner}>
      {items.map(([id, label]) => (
        <TouchableOpacity key={id} style={[s.tab, active === id && s.tabOn]} onPress={() => setActive(id)}>
          <Text style={[s.tabTxt, active === id && s.tabTxtOn]}>{label}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

function ClientApp({ user, onSignOut }) {
  const [tab, setTab] = useState('chat');
  const [msgs, setMsgs] = useState([{ from: 'ai', text: `Hello ${user.name.split(' ')[0]}. Ask me about GST, TDS, income tax, or filing deadlines.` }]);
  const [input, setInput] = useState('');
  const [lang, setLang] = useState('en');
  const [busy, setBusy] = useState(false);
  const [deadlines, setDeadlines] = useState([]);
  const [reqs, setReqs] = useState([]);
  const [bills, setBills] = useState([]);
  const [queries, setQueries] = useState([]);

  useEffect(() => {
    if (tab === 'deadlines') api.deadlines().then(setDeadlines).catch(() => {});
    if (tab === 'todo') {
      api.myRequests().then(setReqs).catch(() => {});
      api.myBilling().then(setBills).catch(() => {});
    }
    if (tab === 'queries') api.myQueries().then(setQueries).catch(() => {});
  }, [tab]);

  const send = async () => {
    const q = input.trim();
    if (!q || busy) return;
    setInput('');
    setBusy(true);
    setMsgs((m) => [...m, { from: 'me', text: q }]);
    try {
      const r = await api.chat(q, lang);
      setMsgs((m) => [...m, { from: 'ai', text: r.answer, refs: r.references, type: r.type }]);
    } catch (e) {
      setMsgs((m) => [...m, { from: 'ai', text: e.message }]);
    }
    setBusy(false);
  };

  return (
    <View style={s.flex}>
      <Header title="RSR CA Assistant" user={user} onSignOut={onSignOut} />
      <Tabs items={[['chat', 'Assistant'], ['deadlines', 'Deadlines'], ['todo', 'To Do & Fees'], ['queries', 'My Questions']]} active={tab} setActive={setTab} />

      {tab === 'chat' && (
        <View style={s.flex}>
          <ScrollView style={s.flex} contentContainerStyle={s.pad}>
            {msgs.map((m, i) => (
              <View key={i} style={[s.bubble, m.from === 'me' ? s.bubbleMe : s.bubbleAi]}>
                <Text style={m.from === 'me' ? s.txtWhite : s.txtInk}>{m.text}</Text>
                {m.refs?.length > 0 && <Text style={s.refTxt}>Ref: {m.refs.map((r) => r.reference).join(', ')}</Text>}
              </View>
            ))}
            {busy && <ActivityIndicator color={C.burgundy} style={{ marginTop: 8 }} />}
          </ScrollView>
          <View style={s.composer}>
            <TouchableOpacity style={s.langBtn} onPress={() => setLang(lang === 'en' ? 'hi' : lang === 'hi' ? 'kn' : lang === 'kn' ? 'ta' : 'en')}>
              <Text style={s.langTxt}>{lang.toUpperCase()}</Text>
            </TouchableOpacity>
            <TextInput style={[s.input, s.flex]} placeholder="Ask a tax or GST question..." value={input} onChangeText={setInput} />
            <TouchableOpacity style={s.btnSend} onPress={send} disabled={busy}>
              <Text style={s.btnPrimaryTxt}>Send</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {tab === 'deadlines' && (
        <ScrollView contentContainerStyle={s.pad}>
          {deadlines.map((d, i) => (
            <View key={i} style={s.card}>
              <Text style={s.cardTitle}>{d.form} · {d.dueDate}</Text>
              <Text style={s.muted}>{d.title} ({d.daysLeft} days left)</Text>
            </View>
          ))}
        </ScrollView>
      )}

      {tab === 'todo' && (
        <ScrollView contentContainerStyle={s.pad}>
          <Text style={s.secTitle}>Document Requests</Text>
          {reqs.map((r) => (
            <View key={r._id} style={s.card}>
              <Text style={s.cardTitle}>{r.title}</Text>
              <Text style={s.muted}>Status: {r.status} · Due {new Date(r.dueDate).toLocaleDateString('en-IN')}</Text>
            </View>
          ))}
          <Text style={s.secTitle}>Fee Invoices</Text>
          {bills.map((b) => (
            <View key={b._id} style={s.card}>
              <Text style={s.cardTitle}>{b.description} — {inr(b.amount)}</Text>
              <Text style={s.muted}>Status: {b.status}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      {tab === 'queries' && (
        <ScrollView contentContainerStyle={s.pad}>
          {queries.map((q) => (
            <View key={q._id} style={s.card}>
              <Text style={s.cardTitle}>{q.question}</Text>
              <Text style={s.muted}>Status: {q.status} · {q.category}</Text>
              {!!q.caReply && <Text style={s.replyBox}>CA Reply: {q.caReply}</Text>}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function AdminApp({ user, onSignOut }) {
  const [tab, setTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [wf, setWf] = useState(null);
  const [agents, setAgents] = useState([]);
  const [queries, setQueries] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [replyId, setReplyId] = useState(null);
  const [replyText, setReplyText] = useState('');

  const load = () => {
    api.stats(7).then(setStats).catch(() => {});
    api.workflowStats().then(setWf).catch(() => {});
    api.agents().then(setAgents).catch(() => {});
    api.queries('unresolved').then(setQueries).catch(() => {});
    api.tasks().then(setTasks).catch(() => {});
  };

  useEffect(() => { load(); }, [tab]);

  const sendReply = async (id) => {
    if (!replyText.trim()) return;
    await api.reply(id, replyText);
    setReplyId(null);
    setReplyText('');
    load();
  };

  return (
    <View style={s.flex}>
      <Header title="RSR CA Admin" user={user} onSignOut={onSignOut} />
      <Tabs items={[['dashboard', 'Overview'], ['agents', 'AI Agents'], ['queries', 'Escalations'], ['workflow', 'Workflow']]} active={tab} setActive={setTab} />

      {tab === 'dashboard' && (
        <ScrollView contentContainerStyle={s.pad}>
          {!stats || !wf ? <ActivityIndicator color={C.burgundy} /> : (
            <>
              <View style={s.kpiRow}>
                <View style={s.kpi}><Text style={s.kpiLbl}>Total Queries</Text><Text style={s.kpiVal}>{stats.totalQueries}</Text></View>
                <View style={s.kpi}><Text style={s.kpiLbl}>AI Handled</Text><Text style={s.kpiVal}>{stats.aiResolutionRate}%</Text></View>
                <View style={s.kpi}><Text style={s.kpiLbl}>Unresolved</Text><Text style={s.kpiVal}>{stats.unresolved}</Text></View>
                <View style={s.kpi}><Text style={s.kpiLbl}>Open Tasks</Text><Text style={s.kpiVal}>{wf.openTasks}</Text></View>
                <View style={s.kpi}><Text style={s.kpiLbl}>Fees Pending</Text><Text style={s.kpiVal}>{inr(wf.feesPending)}</Text></View>
                <View style={s.kpi}><Text style={s.kpiLbl}>ITC Tracked</Text><Text style={s.kpiVal}>{inr(wf.itcTracked)}</Text></View>
              </View>
            </>
          )}
        </ScrollView>
      )}

      {tab === 'agents' && (
        <ScrollView contentContainerStyle={s.pad}>
          {agents.map((a) => (
            <View key={a.id} style={s.card}>
              <Text style={s.cardTitle}>{a.name}</Text>
              <Text style={s.muted}>{a.description}</Text>
              <View style={s.metricRow}>
                {a.metrics.map(([k, v]) => (
                  <View key={k} style={s.metric}><Text style={s.kpiLbl}>{k}</Text><Text style={s.metricVal}>{v}</Text></View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {tab === 'queries' && (
        <ScrollView contentContainerStyle={s.pad}>
          {queries.length === 0 ? <Text style={s.muted}>No unresolved escalations.</Text> : queries.map((q) => (
            <View key={q._id} style={s.card}>
              <Text style={s.cardTitle}>{q.question}</Text>
              <Text style={s.muted}>{q.client?.name} · {q.category}</Text>
              {replyId === q._id ? (
                <View style={{ gap: 8, marginTop: 8 }}>
                  <TextInput style={s.input} placeholder="Write CA reply..." value={replyText} onChangeText={setReplyText} multiline />
                  <TouchableOpacity style={s.btnPrimary} onPress={() => sendReply(q._id)}>
                    <Text style={s.btnPrimaryTxt}>Send Reply & Resolve</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity onPress={() => setReplyId(q._id)}>
                  <Text style={s.link}>Reply & resolve</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      {tab === 'workflow' && (
        <ScrollView contentContainerStyle={s.pad}>
          {tasks.slice(0, 20).map((t) => (
            <View key={t._id} style={s.card}>
              <Text style={s.cardTitle}>{t.title}</Text>
              <Text style={s.muted}>Status: {t.status} · Due {new Date(t.dueDate).toLocaleDateString('en-IN')}</Text>
              {t.status === 'review' && user.role === 'admin' && (
                <TouchableOpacity style={[s.btnPrimary, { marginTop: 8 }]} onPress={async () => { await api.approveTask(t._id); load(); }}>
                  <Text style={s.btnPrimaryTxt}>Approve & Complete</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  pad: { padding: 16, gap: 12 },
  loginWrap: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  loginCard: { backgroundColor: C.card, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: C.rule, gap: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderColor: C.rule },
  crest: { width: 38, height: 38, borderRadius: 10, backgroundColor: C.burgundyDark, alignItems: 'center', justifyContent: 'center' },
  crestTxt: { color: '#F3D299', fontWeight: '700', fontSize: 13 },
  brandTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  h1: { fontSize: 22, fontWeight: '700', color: C.ink },
  muted: { fontSize: 13, color: C.muted },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D8CFC6', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: C.ink },
  btnPrimary: { backgroundColor: C.burgundy, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  btnPrimaryTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
  link: { color: C.burgundy, fontWeight: '600', fontSize: 13.5, marginTop: 4 },
  err: { color: C.err, backgroundColor: C.errBg, padding: 8, borderRadius: 8, fontSize: 13 },
  header: { backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.rule, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: C.ink },
  headerSub: { fontSize: 12, color: C.muted, textTransform: 'capitalize' },
  btnOut: { borderWidth: 1, borderColor: C.rule, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  btnOutTxt: { color: C.burgundy, fontWeight: '600', fontSize: 12.5 },
  tabBar: { backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.rule, maxHeight: 50 },
  tabBarInner: { paddingHorizontal: 12, alignItems: 'center', gap: 8 },
  tab: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  tabOn: { backgroundColor: C.burgundyDark },
  tabTxt: { fontSize: 13, fontWeight: '600', color: C.muted },
  tabTxtOn: { color: '#fff' },
  bubble: { maxWidth: '85%', padding: 12, borderRadius: 12, marginBottom: 8 },
  bubbleMe: { alignSelf: 'flex-end', backgroundColor: C.burgundyDark },
  bubbleAi: { alignSelf: 'flex-start', backgroundColor: C.card, borderWidth: 1, borderColor: C.rule },
  txtWhite: { color: '#fff', fontSize: 14 },
  txtInk: { color: C.ink, fontSize: 14 },
  refTxt: { color: C.burgundy, fontSize: 12, marginTop: 6, fontWeight: '600' },
  composer: { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.rule, alignItems: 'center' },
  langBtn: { borderWidth: 1, borderColor: C.rule, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, backgroundColor: C.bg },
  langTxt: { fontSize: 12, fontWeight: '700', color: C.burgundy },
  btnSend: { backgroundColor: C.burgundy, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 11 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.rule, borderRadius: 12, padding: 14, gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.ink },
  secTitle: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 6 },
  replyBox: { backgroundColor: C.okBg, color: C.ok, padding: 8, borderRadius: 8, fontSize: 13, marginTop: 4 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { width: '48%', backgroundColor: C.card, borderWidth: 1, borderColor: C.rule, borderTopWidth: 3, borderTopColor: C.burgundy, borderRadius: 12, padding: 12 },
  kpiLbl: { fontSize: 11, fontWeight: '700', color: C.muted, textTransform: 'uppercase' },
  kpiVal: { fontSize: 20, fontWeight: '700', color: C.ink, marginTop: 2 },
  metricRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: C.rule },
  metric: { minWidth: 90 },
  metricVal: { fontSize: 15, fontWeight: '700', color: C.ink },
});

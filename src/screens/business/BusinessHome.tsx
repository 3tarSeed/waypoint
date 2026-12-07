import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, InputAccessoryView, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  EMPTY_INPUT, FIELDS, KINDS, REQUIRED_NOTE, SAVE_FAILED, ZIPS_FIELD, statusLine, whereLine, type TextField,
} from '../../../shared/listings/form';
import { SignedOutError, type ListingRepo } from '../../../shared/listings/repo';
import { runAutoChecks } from '../../../shared/listings/checks';
import { INPUT_KEYS, servesZips, type BusinessListing, type ListingInput } from '../../../shared/listings/types';
import { validateListing } from '../../../shared/listings/validate';
import { parseZips } from '../../../shared/listings/zips';
import { BusinessAuthError, type BusinessAuth, type BusinessUser } from '../../business/auth';
import { Button, s as ui } from '../../components/ui';
import { CompassLogo } from '../../components/Icons';
import { PolicyLinks } from '../../components/PolicyLinks';
import { useListings } from '../../state/ListingsSource';
import type { PhotoStore } from '../../../shared/listings/photos';
import { PhotosField } from './PhotosField';
import { clipScroll, colors, fonts, readableWidth } from '../../theme';

type View_ = { name: 'list' } | { name: 'form'; editing?: BusinessListing };

/** The business side of the app: sign in with an emailed code, then add, edit, pause and resume listings. */
type PhotoProps = { photos: PhotoStore; pickPhoto(): Promise<ArrayBuffer | null>; photoUrl(path: string): string };

export function BusinessHome({ auth, repo, photos, pickPhoto, photoUrl }: { auth: BusinessAuth; repo: ListingRepo } & PhotoProps) {
  const router = useRouter();
  const [user, setUser] = useState<BusinessUser | null>(auth.current());
  const [ready, setReady] = useState(auth.ready());
  const [view, setView] = useState<View_>({ name: 'list' });
  // Unsaved changes in the listing form: leaving asks first, so a mis-tap never throws away typing.
  const [dirty, setDirty] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState<null | (() => void)>(null);
  const [deleted, setDeleted] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const guard = (leave: () => void) => () => {
    if (!(dirty && view.name === 'form')) return leave();
    setConfirmLeave(() => leave);
  };
  // The question shows at the top; Cancel sits at the bottom, so bring the question into view when it's asked.
  useEffect(() => {
    if (confirmLeave) scroll.current?.scrollTo({ y: 0, animated: true });
  }, [confirmLeave]);
  const closeForm = () => { setDirty(false); setView({ name: 'list' }); };
  useEffect(() => {
    const sync = () => {
      setReady(auth.ready());
      // Only a different business (or signing out) closes an open form; a token refresh changes nothing.
      setUser((prev) => {
        const next = auth.current();
        if (prev?.ownerId !== next?.ownerId) { setView({ name: 'list' }); setDirty(false); setConfirmLeave(null); }
        return next;
      });
    };
    const off = auth.onChange(sync);
    sync(); // catch a saved session that was restored before we subscribed
    return off;
  }, [auth]);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={clipScroll} ref={scroll} contentContainerStyle={[st.content, readableWidth]} keyboardShouldPersistTaps="handled">
          <View style={st.topRow}>
            <Pressable accessibilityRole="button" onPress={guard(goBack)} style={st.link}>
              <Text maxFontSizeMultiplier={2} style={st.linkText}>Back to deals</Text>
            </Pressable>
            {user && (
              <Pressable accessibilityRole="button" onPress={guard(() => auth.signOut())} style={st.link}>
                <Text maxFontSizeMultiplier={2} style={st.linkText}>Sign out</Text>
              </Pressable>
            )}
          </View>
          <View style={st.brand} accessibilityRole="header">
            <CompassLogo />
            <Text maxFontSizeMultiplier={2} style={st.brandText}>Waypoint for Businesses</Text>
          </View>
          {!ready && (
            <View accessible accessibilityLabel="Checking whether you are signed in" style={st.loading}>
              <ActivityIndicator color={colors.green} />
            </View>
          )}
          {confirmLeave && (
            <View accessible={false} style={st.problems}>
              <Text accessibilityRole="alert" style={st.errorTitle}>You have unsaved changes. Leave without saving them?</Text>
              <View style={st.row}>
                <Button label="Keep editing" onPress={() => setConfirmLeave(null)} />
                <Button label="Discard changes" variant="secondary" onPress={() => { const leave = confirmLeave; setConfirmLeave(null); closeForm(); leave(); }} />
              </View>
            </View>
          )}
          {ready && !user && deleted && <Text accessibilityRole="alert" style={st.done}>Your account and listings have been deleted.</Text>}
          {ready && !user && <SignIn auth={auth} />}
          {ready && !user && <PolicyLinks />}
          {user && view.name === 'list' && (
            <MyListings repo={repo} user={user} onAdd={() => setView({ name: 'form' })} onEdit={(l) => setView({ name: 'form', editing: l })} />
          )}
          {user && view.name === 'list' && <DeleteAccount auth={auth} onDeleted={() => setDeleted(true)} />}
          {user && view.name === 'form' && (
            <ListingForm repo={repo} user={user} editing={view.editing} photoProps={{ photos, pickPhoto, photoUrl }} onDone={closeForm} onCancel={guard(closeForm)} onDirtyChange={setDirty} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Speak a new problem aloud for VoiceOver/TalkBack users; on screen it also appears as an alert. */
/** Google Play requires a way to delete an account made in the app. Asks once, plainly, before deleting. */
function DeleteAccount({ auth, onDeleted }: { auth: BusinessAuth; onDeleted(): void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAnnounce(error);
  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await auth.deleteAccount(); onDeleted(); } catch (e) {
      setError(e instanceof BusinessAuthError ? e.message : "Couldn't delete your account. Please try again in a few minutes.");
      setAsking(false);
    } finally { setBusy(false); }
  };
  return (
    <View style={st.deleteBox}>
      {error && <Text accessibilityRole="alert" style={st.error}>{error}</Text>}
      {!asking && <Button label="Delete my account" variant="secondary" onPress={() => { setError(null); setAsking(true); }} />}
      {asking && (
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="alert" style={st.errorTitle}>Delete your account?</Text>
          <Text style={ui.body}>This removes your sign-in, all your listings and their photos. Shoppers will no longer see your deals. This can&apos;t be undone.</Text>
          <Button label="Keep my account" onPress={() => setAsking(false)} />
          <Button label="Yes, delete everything" variant="secondary" disabled={busy} onPress={remove} />
        </View>
      )}
    </View>
  );
}

function useAnnounce(message: string | null) {
  useEffect(() => { if (message) AccessibilityInfo.announceForAccessibility(message); }, [message]);
}

function SignIn({ auth }: { auth: BusinessAuth }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof BusinessAuthError ? e.message : 'Something went wrong. Try again.'); } finally { setBusy(false); }
  };
  const send = () => run(async () => { await auth.sendCode(email); setSent(true); setCode(''); });
  useAnnounce(error);

  return (
    <View style={st.card}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>List a discount for older customers</Text>
      <Text style={ui.body}>Free for businesses. Shoppers in the ZIP codes you serve see your deal in Waypoint.</Text>
      {!sent ? (
        <>
          <Label text="Email" />
          <TextInput
            accessibilityLabel="Email" style={st.input} value={email} onChangeText={setEmail}
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
          />
          {error && <Text accessibilityRole="alert" style={st.error}>{error}</Text>}
          <Button label="Send me a code" disabled={busy || !email.includes('@')} onPress={send} />
        </>
      ) : (
        <>
          <Text accessibilityRole="text" style={st.notice}>We emailed a 6-digit code to {email.trim()}. It works for one hour.</Text>
          <Label text="6-digit code" />
          <TextInput
            accessibilityLabel="6-digit code" style={[st.input, st.code]} value={code} onChangeText={setCode} maxFontSizeMultiplier={1.5}
            keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={7}
          />
          {error && <Text accessibilityRole="alert" style={st.error}>{error}</Text>}
          <Button label="Sign in" disabled={busy || code.replace(/\D/g, '').length < 6} onPress={() => run(() => auth.verifyCode(email, code))} />
          <Button label="Send a new code" variant="secondary" disabled={busy} onPress={send} />
          <Pressable accessibilityRole="button" onPress={() => { setSent(false); setError(null); }} style={st.link}>
            <Text maxFontSizeMultiplier={2} style={st.linkText}>Use a different email</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function MyListings({ repo, user, onAdd, onEdit }: {
  repo: ListingRepo; user: BusinessUser; onAdd(): void; onEdit(l: BusinessListing): void;
}) {
  const [listings, setListings] = useState<BusinessListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // Refreshing the shopper deal list here means a publish, pause, resume or edit shows up for shoppers at once.
  const { refresh: refreshShopperDeals } = useListings();
  const load = useCallback(async () => {
    await repo.listMine(user.ownerId).then(
      (mine) => { setListings(mine); setError(null); setLoadFailed(false); },
      () => { setError("Couldn't load your listings. Check your connection."); setLoadFailed(true); },
    );
    await refreshShopperDeals();
  }, [repo, user.ownerId, refreshShopperDeals]);
  useEffect(() => { load(); }, [load]);

  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); await load(); } catch (e) { setError(e instanceof SignedOutError ? SIGNED_OUT : SAVE_FAILED); } finally { setBusy(false); }
  };
  useAnnounce(error);

  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>Your listings</Text>
      {error && <Text accessibilityRole="alert" style={st.error}>{error}</Text>}
      {loadFailed && <Button label="Try again" variant="secondary" onPress={load} />}
      {listings?.length === 0 && <Text style={ui.body}>You have no listings yet.</Text>}
      {listings?.map((l, i) => (
        <View key={l.id} testID={`my-listing-${i}`} style={st.card}>
          <Text maxFontSizeMultiplier={2} style={st.name}>{l.name}</Text>
          <Text maxFontSizeMultiplier={2} style={st.savings}>{l.savings}</Text>
          <Text style={[st.status, l.status === 'live' ? st.live : l.status === 'blocked' ? st.blocked : null]}>{statusLine(l)}</Text>
          <Text style={ui.body}>{whereLine(l)}</Text>
          <View style={st.row}>
            <Button label="Edit" variant="secondary" accessibilityLabel={`Edit ${l.name}`} onPress={() => onEdit(l)} />
            {l.status === 'live' && <Button label="Pause" variant="secondary" accessibilityLabel={`Pause ${l.name}`} disabled={busy} onPress={() => act(() => repo.pause(user.ownerId, l.id))} />}
            {l.status === 'paused' && <Button label="Resume" accessibilityLabel={`Resume ${l.name}`} disabled={busy} onPress={() => act(() => repo.resume(user.ownerId, l.id))} />}
            {(l.status === 'draft' || l.status === 'blocked') && <Button label="Publish" accessibilityLabel={`Publish ${l.name}`} disabled={busy} onPress={() => act(() => repo.publish(user.ownerId, l.id))} />}
          </View>
        </View>
      ))}
      <Button label="Add a listing" onPress={onAdd} />
    </View>
  );
}

function ListingForm({ repo, user, editing, photoProps, onDone, onCancel, onDirtyChange }: {
  repo: ListingRepo; user: BusinessUser; editing?: BusinessListing; photoProps: PhotoProps;
  onDone(): void; onCancel(): void; onDirtyChange(dirty: boolean): void;
}) {
  // Keep only the listing's own fields, so a save never echoes back a stale status, owner or id.
  const [f, setF] = useState<ListingInput>(() =>
    editing ? (Object.fromEntries(INPUT_KEYS.map((k) => [k, editing[k]])) as unknown as ListingInput) : EMPTY_INPUT);
  const [minAge, setMinAge] = useState(String(f.minAge));
  const [zipText, setZipText] = useState((editing?.servedZips ?? []).join(', '));
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [offlineWarning, setOfflineWarning] = useState<string[]>([]);
  const inFlight = useRef(false);
  // If a new listing was saved but publishing failed, retry on the same listing instead of creating another.
  const createdId = useRef<string | null>(null);
  useAnnounce(failure);
  useAnnounce(problems.length ? `Please fix: ${problems.join(' ')}` : null);
  useAnnounce(offlineWarning.length ? `Saving this will take your deal off Waypoint until you fix: ${offlineWarning.join(' ')}` : null);

  const parsed = parseZips(zipText);
  const input = (): ListingInput => ({ ...f, minAge: Number(minAge), servedZips: servesZips(f.kind) ? parsed.zips : [] });
  const set = (k: TextField) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const snapshot = JSON.stringify([f, minAge, zipText]);
  const initial = useRef(snapshot);
  useEffect(() => { onDirtyChange(snapshot !== initial.current); }, [snapshot, onDirtyChange]);

  const submit = async (publish: boolean, confirmed = false) => {
    if (inFlight.current) return;
    const i = input();
    const strict = publish || editing?.status === 'live' || editing?.status === 'blocked';
    const errors = strict ? validateListing(i) : validateListing(i).filter((e) => e.startsWith('Minimum age'));
    if (parsed.rejected.length && servesZips(i.kind)) errors.push(`Not a ZIP code: ${parsed.rejected.join(', ')}`);
    setProblems(errors);
    setFailure(null);
    if (errors.length) return;
    // A live deal that fails the server's checks after this edit goes offline: say so before saving.
    if (editing?.status === 'live' && !confirmed) {
      const failing = runAutoChecks(i).filter((c) => !c.ok).map((c) => c.message);
      setOfflineWarning(failing);
      if (failing.length) return;
    }
    setOfflineWarning([]);
    inFlight.current = true;
    setSaving(true);
    try {
      if (editing) {
        await repo.update(user.ownerId, editing.id, i);
        if (publish) await repo.publish(user.ownerId, editing.id);
      }
      else {
        if (createdId.current) await repo.update(user.ownerId, createdId.current, i);
        else createdId.current = (await repo.create(user.ownerId, i)).id;
        if (publish) await repo.publish(user.ownerId, createdId.current);
      }
    } catch (e) {
      setFailure(e instanceof SignedOutError ? SIGNED_OUT : SAVE_FAILED);
      return;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
    // Files of removed photos are deleted only once the listing no longer points at them.
    for (const p of editing?.photos ?? []) if (!i.photos.includes(p)) photoProps.photos.remove(p).catch(() => {});
    onDone();
  };

  return (
    <View style={{ gap: 6 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>{editing ? 'Edit listing' : 'New listing'}</Text>
      <Text style={ui.body}>{REQUIRED_NOTE}</Text>
      {FIELDS.map((fd) => (
        <View key={fd.key} style={st.field}>
          <Label text={`${fd.label} *`} />
          <Text maxFontSizeMultiplier={1.6} style={st.hint}>{fd.hint}</Text>
          <TextInput
            accessibilityLabel={fd.label} accessibilityHint={fd.hint} style={st.input}
            value={fd.key === 'minAge' ? minAge : String(f[fd.key] ?? '')}
            onChangeText={fd.key === 'minAge' ? setMinAge : set(fd.key)}
            keyboardType={fd.keyboard === 'phone' ? 'phone-pad' : fd.keyboard === 'number' ? 'number-pad' : 'default'}
            inputAccessoryViewID={fd.keyboard === 'phone' || fd.keyboard === 'number' ? NUMBERS_DONE : undefined}
            autoCapitalize={fd.key === 'state' ? 'characters' : 'sentences'}
          />
          {fd.key === 'zip' && <KindChoice value={f.kind} onChange={(k) => setF((p) => ({ ...p, kind: k }))} />}
        </View>
      ))}
      {servesZips(f.kind) && (
        <View style={st.field}>
          <Label text={`${ZIPS_FIELD.label} *`} />
          <Text maxFontSizeMultiplier={1.6} style={st.hint}>{ZIPS_FIELD.hint}</Text>
          <TextInput
            accessibilityLabel={ZIPS_FIELD.label} accessibilityHint={ZIPS_FIELD.hint} style={[st.input, { minHeight: 80 }]}
            multiline value={zipText} onChangeText={setZipText} keyboardType="numbers-and-punctuation"
          />
          {parsed.rejected.length > 0 && <Text accessibilityLiveRegion="polite" style={st.error}>Not a ZIP code: {parsed.rejected.join(', ')}</Text>}
        </View>
      )}
      <PhotosField
        ownerId={user.ownerId} photos={f.photos} onChange={(next) => setF((p) => ({ ...p, photos: next }))}
        store={photoProps.photos} pick={photoProps.pickPhoto} url={photoProps.photoUrl} disabled={saving}
      />
      {offlineWarning.length > 0 && (
        <View accessible accessibilityRole="alert" style={st.problems}>
          <Text style={st.errorTitle}>Saving this will take your deal off Waypoint until you fix:</Text>
          {offlineWarning.map((p) => <Text key={p} style={st.error}>{p}</Text>)}
        </View>
      )}
      {offlineWarning.length > 0 && <Button label="Save anyway" variant="secondary" disabled={saving} onPress={() => submit(false, true)} />}
      {problems.length > 0 && (
        <View accessible accessibilityRole="alert" style={st.problems}>
          <Text style={st.errorTitle}>Please fix these first:</Text>
          {problems.map((p) => <Text key={p} style={st.error}>{p}</Text>)}
        </View>
      )}
      {failure && <Text accessibilityRole="alert" style={st.error}>{failure}</Text>}
      <View style={[st.row, { marginTop: 8 }]}>
        {editing?.status === 'draft' ? (
          <>
            <Button label="Save and publish" disabled={saving} onPress={() => submit(true)} />
            <Button label="Save changes" variant="secondary" disabled={saving} onPress={() => submit(false)} />
          </>
        ) : editing ? (
          <Button label={editing.status === 'blocked' ? 'Save and publish' : 'Save changes'} disabled={saving} onPress={() => submit(false)} />
        ) : (
          <>
            <Button label="Publish" disabled={saving} onPress={() => submit(true)} />
            <Button label="Save draft" variant="secondary" disabled={saving} onPress={() => submit(false)} />
          </>
        )}
        <Button label="Cancel" variant="secondary" disabled={saving} onPress={onCancel} />
      </View>
      {Platform.OS === 'ios' && (
        // iPhone number keypads have no return key; this bar adds a Done button above them.
        <InputAccessoryView nativeID={NUMBERS_DONE}>
          <View style={st.doneBar}>
            <Button label="Done" variant="secondary" onPress={() => Keyboard.dismiss()} />
          </View>
        </InputAccessoryView>
      )}
    </View>
  );
}

function KindChoice({ value, onChange }: { value: ListingInput['kind']; onChange(k: ListingInput['kind']): void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ gap: 8, marginTop: 14 }}>
      <Label text="How do customers get your service? *" />
      {KINDS.map((k) => {
        const on = value === k.value;
        return (
          <Pressable
            key={k.value} accessibilityRole="radio" accessibilityLabel={k.label} accessibilityState={{ checked: on }}
            onPress={() => onChange(k.value)} style={[st.choice, on && st.choiceOn]}
          >
            <View style={[st.dot, on && st.dotOn]} />
            <Text maxFontSizeMultiplier={2} style={st.choiceText}>{k.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Label({ text }: { text: string }) {
  // Field names may grow a little more than their examples (1.6×), so a name never reads smaller than its example.
  return <Text maxFontSizeMultiplier={2.2} style={st.label}>{text}</Text>;
}

const NUMBERS_DONE = 'numbers-done';
const SIGNED_OUT = 'You have been signed out. Sign in again (Sign out, then sign back in), then make your changes again.';

const st = StyleSheet.create({
  deleteBox: { marginTop: 28, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.border, gap: 12 },
  done: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 25, color: colors.greenDark },
  doneBar: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.border },
  loading: { paddingVertical: 32, alignItems: 'center' },
  content: { padding: 18, paddingBottom: 48, gap: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: fonts.bold, fontSize: 17, color: colors.green, textDecorationLine: 'underline' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { fontFamily: fonts.serif, fontSize: 24, color: colors.navy, flexShrink: 1 },
  card: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  h1: { fontFamily: fonts.serif, fontSize: 24, color: colors.navy },
  label: { fontFamily: fonts.bold, fontSize: 17, color: colors.navy, marginTop: 6 },
  hint: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted },
  input: { minHeight: 52, borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 10, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.body, fontSize: 18, color: colors.navy },
  code: { fontSize: 26, letterSpacing: 6 },
  field: { gap: 4, marginTop: 6 },
  notice: { backgroundColor: colors.greenTint, color: colors.greenDark, borderRadius: 10, padding: 12, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  error: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.warning },
  errorTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.warning },
  problems: { backgroundColor: colors.warningTint, borderRadius: 10, padding: 12, gap: 4 },
  name: { fontFamily: fonts.bold, fontSize: 20, color: colors.navy },
  savings: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy },
  status: { fontFamily: fonts.bold, fontSize: 17, color: colors.muted },
  live: { color: colors.green },
  blocked: { color: colors.warning },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, padding: 12, backgroundColor: colors.card },
  choiceOn: { borderColor: colors.green, backgroundColor: colors.greenTint },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.muted },
  dotOn: { borderColor: colors.green, backgroundColor: colors.green },
  choiceText: { fontFamily: fonts.body, fontSize: 17, color: colors.navy, flexShrink: 1 },
});

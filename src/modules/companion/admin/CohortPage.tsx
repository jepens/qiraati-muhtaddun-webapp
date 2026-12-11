import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ACTIVE_DAYS, buildCohorts, formatShortWibDate, type MosqueCohort } from '../lib/cohort';
import { LEVELS } from '../lib/progress';
import { jakartaDate } from '../lib/streak';
import { fetchCohortProfiles, fetchCompletionUserIds } from '../services/cohortService';

/**
 * Admin view of the companion's learners per mosque link (MVP plan T24). Read-only. Mounted
 * by the host admin dashboard at /admin/belajar (lazy, like the learner routes).
 */

const ALL = 'all';
const NONE = 'none';
const cohortKey = (cohort: MosqueCohort) => cohort.slug ?? NONE;
const cohortLabel = (slug: string | null) => slug ?? 'Tanpa masjid';

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

export default function CohortPage() {
  const [selected, setSelected] = useState<string>(ALL);
  const profiles = useQuery({ queryKey: ['admin', 'learn-cohort-profiles'], queryFn: fetchCohortProfiles });
  const completions = useQuery({ queryKey: ['admin', 'learn-cohort-completions'], queryFn: fetchCompletionUserIds });

  if (profiles.isPending || completions.isPending) {
    return (
      <div className="flex justify-center p-8" role="status" aria-label="Memuat">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  if (profiles.isError || completions.isError) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertTitle>Data peserta belum bisa dimuat</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>Periksa koneksi, lalu coba lagi.</p>
            <Button variant="outline" size="sm" onClick={() => Promise.all([profiles.refetch(), completions.refetch()])}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const cohorts = buildCohorts(profiles.data, completions.data, jakartaDate());
  const shown = selected === ALL ? cohorts : cohorts.filter((cohort) => cohortKey(cohort) === selected);
  const members = shown.flatMap((cohort) => cohort.members);
  const sum = (pick: (cohort: MosqueCohort) => number) => shown.reduce((total, cohort) => total + pick(cohort), 0);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Kohort Pendamping Belajar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Peserta /belajar per masjid, dikelompokkan dari link <code>?m=</code> yang mereka buka pertama kali. Hanya
          untuk dibaca.
        </p>
      </div>

      {cohorts.length === 0 ? (
        <Alert>
          <AlertTitle>Belum ada peserta</AlertTitle>
          <AlertDescription>
            Bagikan link <code>/belajar?m=nama-masjid</code> di situs atau grup masjid; peserta akan muncul di sini
            setelah menekan &ldquo;Mulai belajar&rdquo;.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="w-[260px]" aria-label="Pilih masjid">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua masjid ({profiles.data.length})</SelectItem>
                {cohorts.map((cohort) => (
                  <SelectItem key={cohortKey(cohort)} value={cohortKey(cohort)}>
                    {cohortLabel(cohort.slug)} ({cohort.members.length})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat value={members.length} label="peserta" />
            <Stat value={sum((c) => c.placed)} label="sudah tes penempatan" />
            <Stat value={sum((c) => c.activeRecently)} label={`aktif ${ACTIVE_DAYS} hari terakhir`} />
            <Stat value={sum((c) => c.lessonsDone)} label="pelajaran selesai" />
          </div>

          {selected === ALL && (
            <section aria-labelledby="per-masjid" className="space-y-2">
              <h2 id="per-masjid" className="text-lg font-semibold">
                Per masjid
              </h2>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Masjid</TableHead>
                      <TableHead className="text-right">Peserta</TableHead>
                      <TableHead className="text-right">Sudah tes</TableHead>
                      <TableHead className="text-right">Aktif {ACTIVE_DAYS} hari</TableHead>
                      <TableHead>Level A / B / C / D</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cohorts.map((cohort) => (
                      <TableRow key={cohortKey(cohort)}>
                        <TableCell className="font-medium">{cohortLabel(cohort.slug)}</TableCell>
                        <TableCell className="text-right">{cohort.members.length}</TableCell>
                        <TableCell className="text-right">{cohort.placed}</TableCell>
                        <TableCell className="text-right">{cohort.activeRecently}</TableCell>
                        <TableCell>{LEVELS.map((level) => cohort.levels[level]).join(' / ')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          )}

          <section aria-labelledby="peserta" className="space-y-2">
            <h2 id="peserta" className="text-lg font-semibold">
              Peserta
            </h2>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Peserta</TableHead>
                    {selected === ALL && <TableHead>Masjid</TableHead>}
                    <TableHead>Bergabung</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead className="text-right">Streak / rekor</TableHead>
                    <TableHead className="text-right">Pelajaran</TableHead>
                    <TableHead>Aktif terakhir</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.userId}>
                      <TableCell className="font-mono text-xs" title={member.userId}>
                        {member.userId.slice(0, 8)}
                      </TableCell>
                      {selected === ALL && <TableCell>{cohortLabel(member.mosqueSlug)}</TableCell>}
                      <TableCell>{formatShortWibDate(member.joinedAt)}</TableCell>
                      <TableCell>{member.level ?? <span className="text-muted-foreground">belum tes</span>}</TableCell>
                      <TableCell className="text-right">
                        {member.streakNow} / {member.streakBest}
                      </TableCell>
                      <TableCell className="text-right">{member.lessonsDone}</TableCell>
                      <TableCell>
                        {member.lastActive ? formatShortWibDate(member.lastActive) : <span className="text-muted-foreground">belum ada</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs text-muted-foreground">
              Peserta ditampilkan dengan potongan ID akun, tanpa nama atau email. &ldquo;Aktif terakhir&rdquo; adalah hari
              terakhir menyelesaikan pelajaran (WIB).
            </p>
          </section>
        </>
      )}
    </div>
  );
}

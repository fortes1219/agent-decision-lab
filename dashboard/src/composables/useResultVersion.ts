import { computed } from 'vue';
import { MODEL_NAME_FIELD, SHORT_HASH_LENGTH } from '@/constants';
import { useManifestQuery } from '@/queries/use-manifest-query';
import { useRunsQuery } from '@/queries/use-runs-query';
import type { Manifest, Runs } from '@/service/api/data';

const short = (hash: string) => hash.slice(0, SHORT_HASH_LENGTH);

/** The base model every run starts from; undefined unless the runs name exactly one. */
function modelOf(runs: Runs) {
  const names = new Set(runs.runs.map(run => run.fields[MODEL_NAME_FIELD]).filter(name => typeof name === 'string'));
  return names.size === 1 ? [...names][0] : undefined;
}

function versionOf(manifest: Manifest, runs?: Runs) {
  const testSha256 = manifest.datasets.find(dataset => dataset.split === 'test')?.sha256;
  return {
    /** The exporter's commit, which the results on the page were built with. */
    commit: manifest.exporter_commit,
    shortCommit: short(manifest.exporter_commit),
    /** Whether tracked files had changes not yet committed when the export ran. */
    uncommitted: manifest.uncommitted_changes,
    /** The test split's SHA-256; undefined when the manifest lists no test split. */
    testSha256,
    /** The repository at that commit. */
    commitUrl: `${manifest.repository}/tree/${manifest.exporter_commit}`,
    model: runs && modelOf(runs)
  };
}
export type ResultVersion = ReturnType<typeof versionOf>;

/** The model and the result version the top bar and the guide's limits line show, from manifest.json and runs.json. */
export function useResultVersion() {
  const manifest = useManifestQuery();
  const runs = useRunsQuery();
  return {
    /** Once the manifest is read and valid; the model joins once the runs are read. */
    version: computed(() => manifest.data.value && versionOf(manifest.data.value, runs.data.value)),
    /** Why the manifest could not be shown; null while reading or once read. */
    error: computed(() => manifest.error.value)
  };
}

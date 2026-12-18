import { computed, type ComputedRef } from 'vue';
import { SHORT_HASH_LENGTH } from '@/constants';
import { useManifestQuery } from '@/queries/use-manifest-query';
import type { Manifest } from '@/service/api/data';
import type { AppError } from '@/service/error';

export interface ResultVersion {
  /** The exporter's commit, which the results on the page were built with. */
  commit: string;
  shortCommit: string;
  /** Whether tracked files had changes not yet committed when the export ran. */
  uncommitted: boolean;
  /** The test split's SHA-256, full and shortened; undefined when the manifest lists no test split. */
  testSha256: string | undefined;
  shortTestSha256: string | undefined;
  /** The repository at that commit. */
  commitUrl: string;
}

export interface UseResultVersion {
  /** The top bar's facts, once the manifest is read and valid. */
  version: ComputedRef<ResultVersion | undefined>;
  /** Why the manifest could not be shown; null while reading or once read. */
  error: ComputedRef<AppError | null>;
}

const short = (hash: string) => hash.slice(0, SHORT_HASH_LENGTH);

function versionOf(manifest: Manifest): ResultVersion {
  const testSha256 = manifest.datasets.find(dataset => dataset.split === 'test')?.sha256;
  return {
    commit: manifest.exporter_commit,
    shortCommit: short(manifest.exporter_commit),
    uncommitted: manifest.uncommitted_changes,
    testSha256,
    shortTestSha256: testSha256 && short(testSha256),
    commitUrl: `${manifest.repository}/tree/${manifest.exporter_commit}`
  };
}

/** The result version the top bar shows, from manifest.json. */
export function useResultVersion(): UseResultVersion {
  const query = useManifestQuery();
  return {
    version: computed(() => (query.data.value ? versionOf(query.data.value) : undefined)),
    error: computed(() => query.error.value)
  };
}

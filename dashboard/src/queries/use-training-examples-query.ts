import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getTrainingExamples, type TrainingExamples } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Every training item with its gold answer; read only by the training examples screen, once it opens. */
export function useTrainingExamplesQuery() {
  return useQuery<TrainingExamples, AppError>({
    queryKey: dataKeys.trainingExamples(),
    queryFn: ({ signal }) => getTrainingExamples(signal)
  });
}

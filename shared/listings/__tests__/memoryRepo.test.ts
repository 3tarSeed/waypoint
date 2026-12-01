import { MemoryListingRepo } from '../memoryRepo';
import { runRepoContract } from '../testing/repoContract';

runRepoContract('memory', async () => new MemoryListingRepo());

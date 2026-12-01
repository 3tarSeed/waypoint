import { PgliteListingRepo } from './pgliteRepo';
import { freshDb } from './harness';
import { runRepoContract } from '../shared/listings/testing/repoContract';

runRepoContract('postgres (pglite)', async () => new PgliteListingRepo(await freshDb()));

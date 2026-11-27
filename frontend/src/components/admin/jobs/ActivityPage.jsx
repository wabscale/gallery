import { Container } from '@mui/material';
import { PageHeader } from '../common/DataList';
import { jobsAPI } from '../../../services/api';
import ActivityFeed from './ActivityFeed';

const fetchJobs = (params) => jobsAPI.list(params);
const retryJob = (id) => jobsAPI.retry(id);

// Organization view of background work: uploads, ZIPs and emails.
const ActivityPage = () => (
  <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
    <PageHeader title="Activity" subtitle="Photo processing, download archives and emails, live as they run." />
    <ActivityFeed fetcher={fetchJobs} onRetry={retryJob} />
  </Container>
);

export default ActivityPage;

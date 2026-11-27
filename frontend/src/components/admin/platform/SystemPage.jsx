import { Container, Grid, Typography, Box } from '@mui/material';
import { PageHeader } from '../common/DataList';
import { platformAPI } from '../../../services/api';
import ActivityFeed from '../jobs/ActivityFeed';
import EmailAccountCard from './system/EmailAccountCard';
import WorkersCard from './system/WorkersCard';

const fetchJobs = (params) => platformAPI.jobs(params);
const retryJob = (id) => platformAPI.retryJob(id);

// Super admin view of email delivery, workers and all background jobs.
const SystemPage = () => (
  <Container maxWidth="xl" sx={{ py: { xs: 2.5, sm: 4 } }}>
    <PageHeader title="System" subtitle="Email delivery, background workers and every job across organizations." />
    <Grid container spacing={{ xs: 2, sm: 2.5 }} sx={{ mb: { xs: 3, sm: 4 } }}>
      <Grid size={{ xs: 12, md: 6 }}><EmailAccountCard /></Grid>
      <Grid size={{ xs: 12, md: 6 }}><WorkersCard /></Grid>
    </Grid>
    <Box sx={{ mb: 1.5 }}>
      <Typography variant="h6" fontWeight={700}>Background jobs</Typography>
      <Typography variant="body2" color="text.secondary">Live across all organizations. Click a job for details.</Typography>
    </Box>
    <ActivityFeed fetcher={fetchJobs} onRetry={retryJob} showOrg />
  </Container>
);

export default SystemPage;

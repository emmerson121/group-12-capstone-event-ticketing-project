// import { useState } from 'react';
// import { Link as RouterLink, useParams } from 'react-router-dom';
// import { Alert, Box, Button, Stack, Typography } from '@mui/material';
// import Checkout from '../components/Checkout.jsx';
// import TicketForm from '../components/TicketForm.jsx';
// import { useAuth } from '../auth/AuthContext.jsx';
// import { useEvent } from '../hooks/useEvent.js';
// import { formatDate } from '../lib/format.js';
// import EventCover from '../components/EventCover.jsx';

// export default function EventPage() {
//   const { id } = useParams();
//   const { event, status } = useEvent(id);
//   const { user } = useAuth();
//   const [booking, setBooking] = useState(null);

//   if (status === 'loading') return <Typography role="status">Loading event…</Typography>;
//   if (status === 'notfound') return <Alert severity="warning">That event does not exist.</Alert>;
//   if (status === 'error') return <Alert severity="error">Could not load this event. Please try again.</Alert>;

//   return (
//     <Stack spacing={3}>
//       <Button component={RouterLink} to="/" sx={{ alignSelf: 'flex-start' }}>
//         ← All events
//       </Button>
//       <EventCover event={event} height={{ xs: 220, md: 360 }} sx={{ borderRadius: 3 }} />
//       <Box>
//         <Typography variant="h4" component="h1">
//           {event.title}
//         </Typography>
//         <Typography color="text.secondary">
//           {event.venue}, {event.city} · {formatDate(event.startsAt)}
//         </Typography>
//       </Box>

//       {!user ? (
//         <Alert
//           severity="info"
//           action={<Button color="inherit" component={RouterLink} to="/login" state={{ from: `/events/${id}` }}>Log in to book</Button>}
//         >
//           Log in or create an account to buy tickets.
//         </Alert>
//       ) : user.role !== 'attendee' ? (
//         <Alert severity="info">You are logged in as {user.role}. Only attendee accounts can buy tickets.</Alert>
//       ) : booking ? (
//         <Checkout booking={booking} event={event} onRestart={() => setBooking(null)} />
//       ) : (
//         <TicketForm event={event} onBooked={setBooking} />
//       )}
//     </Stack>
//   );
// }

import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import Checkout from '../components/Checkout.jsx';
import TicketForm from '../components/TicketForm.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useEvent } from '../hooks/useEvent.js';
import { formatDate } from '../lib/format.js';
import EventCover from '../components/EventCover.jsx';

export default function EventPage() {
  const { id } = useParams();
  const { event, status } = useEvent(id);
  const { user } = useAuth();

  // Booking returned by TicketForm (ticket reserved, payment NOT yet made)
  const [booking, setBooking] = useState(null);

  // Controls the success modal. It only opens after payment succeeds.
  const [showSuccess, setShowSuccess] = useState(false);

  // Try common ID field names; adjust if your API uses something else
  const ticketId =
    booking?.ticketId ??
    booking?.id ??
    booking?._id ??
    booking?.ticket?.id ??
    booking?.ticket?._id ??
    booking?.booking?.id ??
    booking?.booking?._id;

  // Called by TicketForm after the ticket is booked.
  // We only store the booking here, so Checkout shows with the pay buttons.
  const handleBooked = (newBooking) => {
    setBooking(newBooking);
  };

  // Called by Checkout ONLY when payment succeeds (approved card).
  // This is the moment we show "Event ticket booked successfully".
  const handlePaid = (updatedBooking) => {
    // Checkout may pass back the updated (paid) booking; keep it if so
    if (updatedBooking) setBooking(updatedBooking);
    setShowSuccess(true);
  };

  // Closing the modal reveals the full paid ticket details in Checkout
  const handleViewDetails = () => {
    setShowSuccess(false);
  };

  if (status === 'loading') return <Typography role="status">Loading event…</Typography>;
  if (status === 'notfound') return <Alert severity="warning">That event does not exist.</Alert>;
  if (status === 'error') return <Alert severity="error">Could not load this event. Please try again.</Alert>;

  return (
    <Stack spacing={3}>
      <Button component={RouterLink} to="/" sx={{ alignSelf: 'flex-start' }}>
        ← All events
      </Button>
      <EventCover event={event} height={{ xs: 220, md: 360 }} sx={{ borderRadius: 3 }} />
      <Box>
        <Typography variant="h4" component="h1">
          {event.title}
        </Typography>
        <Typography color="text.secondary">
          {event.venue}, {event.city} · {formatDate(event.startsAt)}
        </Typography>
      </Box>

      {/* Not logged in: prompt the user to log in */}
      {!user ? (
        <Alert
          severity="info"
          action={<Button color="inherit" component={RouterLink} to="/login" state={{ from: `/events/${id}` }}>Log in to book</Button>}
        >
          Log in or create an account to buy tickets.
        </Alert>
      ) : /* Logged in but not an attendee: cannot buy tickets */ user.role !== 'attendee' ? (
        <Alert severity="info">You are logged in as {user.role}. Only attendee accounts can buy tickets.</Alert>
      ) : /* Booked: always show Checkout (pay with approved/declined card, ticket details) */ booking ? (
        <Checkout
          booking={booking}
          event={event}
          onPaid={handlePaid} // new: fires only when payment succeeds
          onRestart={() => {
            // Let the attendee book again: clear booking and modal state
            setBooking(null);
            setShowSuccess(false);
          }}
        />
      ) : (
        /* No booking yet: show the booking form */
        <TicketForm event={event} onBooked={handleBooked} />
      )}

      {/* Success modal: shown only after payment. White background, green tick next to "Success" */}
      <Dialog
        open={showSuccess}
        onClose={handleViewDetails}
        aria-labelledby="booking-success-title"
        aria-describedby="booking-success-description"
        fullWidth
        maxWidth="xs"
        slotProps={{
          paper: {
            sx: { bgcolor: '#fff', color: 'text.primary', borderRadius: 3, p: 1 },
          },
        }}
      >
        <DialogTitle
          id="booking-success-title"
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, fontWeight: 700 }}
        >
          Success
          <CheckCircleIcon sx={{ color: '#2e7d32', fontSize: 32 }} />
        </DialogTitle>

        <DialogContent sx={{ textAlign: 'center' }}>
          <DialogContentText id="booking-success-description" sx={{ color: 'text.primary' }}>
            Event ticket booked successfully
          </DialogContentText>
        </DialogContent>

        <DialogActions sx={{ justifyContent: 'center', pb: 2 }}>
          {/* Shows the ticket ID; closing the modal reveals the full ticket details */}
          <Button onClick={handleViewDetails} variant="contained" color="success" autoFocus>
            {ticketId ? `View ticket details (ID: ${ticketId})` : 'View ticket details'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
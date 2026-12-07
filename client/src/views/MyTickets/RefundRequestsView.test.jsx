import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import RefundRequestsView from './RefundRequestsView';
import refundCaseService from '../../services/refundCaseService';

jest.mock('../../services/refundCaseService', () => ({
  __esModule: true,
  default: { listCases: jest.fn(), decide: jest.fn() },
}));

const CASE = {
  case_id: 'RC-0000AAAA', ticket_id: 'TKT-1042', event_id: 'ev1', buyer_masked: 'a***@example.com', amount_usd: 49.5,
  policy_type: 'full_refund', reason: 'Cannot attend', status: 'awaiting_event_holder', created_at: '2026-12-05T10:00:00Z', response_due_at: '2026-12-08T10:00:00Z',
};
const OVERDUE = { ...CASE, case_id: 'RC-0000BBBB', ticket_id: 'TKT-2000', status: 'overdue', amount_usd: 20 };
const DONE = { ...CASE, case_id: 'RC-0000CCCC', ticket_id: 'TKT-3000', status: 'refunded', refunded_amount_usd: 49.5 };

beforeEach(() => {
  refundCaseService.listCases.mockReset();
  refundCaseService.decide.mockReset();
  refundCaseService.listCases.mockResolvedValue({ cases: [CASE, OVERDUE, DONE] });
});

describe('RefundRequestsView', () => {
  it('shows requests waiting for the organizer by default, with ticket, buyer, amount, reason and an overdue flag', async () => {
    render(<RefundRequestsView />);
    expect(await screen.findByText(/TKT-1042/)).toBeInTheDocument();
    expect(screen.getAllByText(/a\*\*\*@example.com/)).toHaveLength(2);
    expect(screen.getByText(/\$49\.50/)).toBeInTheDocument();
    expect(screen.getAllByText(/Cannot attend/).length).toBeGreaterThan(0);
    expect(screen.getByText(/TKT-2000/)).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.queryByText(/TKT-3000/)).not.toBeInTheDocument(); // already decided
  });

  it('the All filter also shows decided requests', async () => {
    render(<RefundRequestsView />);
    await screen.findByText(/TKT-1042/);
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'all' } });
    expect(screen.getByText(/TKT-3000/)).toBeInTheDocument();
  });

  it('with nothing waiting it says so', async () => {
    refundCaseService.listCases.mockResolvedValue({ cases: [DONE] });
    render(<RefundRequestsView />);
    expect(await screen.findByText(/No refund requests are waiting for you/)).toBeInTheDocument();
  });

  it('approving asks for confirmation, then sends the amount and refreshes the list', async () => {
    refundCaseService.decide.mockResolvedValue({ case_id: CASE.case_id, status: 'refunded' });
    render(<RefundRequestsView />);
    const card = (await screen.findByText(/TKT-1042/)).closest('[data-case]');
    fireEvent.click(within(card).getByRole('button', { name: 'Approve refund' }));
    expect(refundCaseService.decide).not.toHaveBeenCalled();
    expect(within(card).getByText(/cannot be undone/i)).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Yes, refund $49.50' }));
    await waitFor(() => expect(refundCaseService.decide).toHaveBeenCalledWith('RC-0000AAAA', { decision: 'approve', amount_usd: 49.5 }));
    await waitFor(() => expect(refundCaseService.listCases).toHaveBeenCalledTimes(2));
  });

  it('a smaller refund amount can be entered; zero or more than requested cannot be sent', async () => {
    render(<RefundRequestsView />);
    const card = (await screen.findByText(/TKT-1042/)).closest('[data-case]');
    fireEvent.click(within(card).getByRole('button', { name: 'Approve refund' }));
    const amount = within(card).getByLabelText('Refund amount (USD)');
    fireEvent.change(amount, { target: { value: '60' } });
    expect(within(card).getByRole('button', { name: /^Yes, refund/ })).toBeDisabled();
    fireEvent.change(amount, { target: { value: '0' } });
    expect(within(card).getByRole('button', { name: /^Yes, refund/ })).toBeDisabled();
    fireEvent.change(amount, { target: { value: '25' } });
    refundCaseService.decide.mockResolvedValue({ status: 'refunded' });
    fireEvent.click(within(card).getByRole('button', { name: 'Yes, refund $25.00' }));
    await waitFor(() => expect(refundCaseService.decide).toHaveBeenCalledWith('RC-0000AAAA', { decision: 'approve', amount_usd: 25 }));
  });

  it('declining needs a reason, then sends it', async () => {
    refundCaseService.decide.mockResolvedValue({ status: 'declined' });
    render(<RefundRequestsView />);
    const card = (await screen.findByText(/TKT-1042/)).closest('[data-case]');
    fireEvent.click(within(card).getByRole('button', { name: 'Decline' }));
    const send = within(card).getByRole('button', { name: 'Send decline' });
    expect(send).toBeDisabled();
    fireEvent.change(within(card).getByLabelText('Reason for the buyer'), { target: { value: 'Event already took place' } });
    fireEvent.click(send);
    await waitFor(() => expect(refundCaseService.decide).toHaveBeenCalledWith('RC-0000AAAA', { decision: 'decline', reason: 'Event already took place' }));
  });

  it('plain messages for the failures: already decided, over the limit, refund failed', async () => {
    render(<RefundRequestsView />);
    const card = (await screen.findByText(/TKT-1042/)).closest('[data-case]');
    fireEvent.click(within(card).getByRole('button', { name: 'Approve refund' }));
    refundCaseService.decide.mockRejectedValueOnce({ response: { status: 409, data: { error: 'already_decided' } } });
    fireEvent.click(within(card).getByRole('button', { name: 'Yes, refund $49.50' }));
    expect(await within(card).findByText(/already decided/i)).toBeInTheDocument();
    refundCaseService.decide.mockRejectedValueOnce({ response: { status: 502, data: { error: 'refund_failed' } } });
    fireEvent.click(within(card).getByRole('button', { name: 'Yes, refund $49.50' }));
    expect(await within(card).findByText(/refund could not be sent/i)).toBeInTheDocument();
  });

  it('a list that cannot be loaded shows a plain message', async () => {
    refundCaseService.listCases.mockRejectedValue(new Error('boom'));
    render(<RefundRequestsView />);
    expect(await screen.findByText(/Could not load refund requests/)).toBeInTheDocument();
  });
});

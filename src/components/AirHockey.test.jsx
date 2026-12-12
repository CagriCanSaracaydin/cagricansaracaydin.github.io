import { fireEvent, render, screen } from '@testing-library/react';
import Projects from './Projects';
import { createTable, stepTable } from './AirHockey';

test('a puck sliding into the left goal mouth scores for the FPGA', () => {
  const table = createTable();
  Object.assign(table.puck, { x: 30, y: 70, vx: -8, vy: 0 });
  table.you.y = 30; // keep the player's mallet out of the way

  expect(stepTable(table, { x: 40, y: 30 })).toBe('fpga');
});

test('a puck hitting the side wall outside the goal mouth bounces back', () => {
  const table = createTable();
  Object.assign(table.puck, { x: 211, y: 30, vx: 6, vy: 0 });
  table.fpga.y = 110;

  expect(stepTable(table, null)).toBeNull();
  expect(table.puck.vx).toBeLessThan(0);
  expect(table.puck.x).toBeLessThanOrEqual(216);
});

test('a mallet sends an approaching puck back the other way', () => {
  const table = createTable();
  Object.assign(table.puck, { x: 58, y: 70, vx: -3, vy: 0 });
  table.you.x = 44;
  table.you.y = 70;

  stepTable(table, { x: 44, y: 70 });
  expect(table.puck.vx).toBeGreaterThan(0);
});

test('only the CS303 card offers air hockey, and closing it restores the thumbnail', () => {
  render(<Projects />);

  const play = screen.getAllByRole('button', { name: /play air hockey/i });
  expect(play).toHaveLength(1);
  expect(play[0].closest('.projects__card')).toHaveTextContent('Electronic Air-Hockey Project (CS303)');

  fireEvent.click(play[0]);
  const game = screen.getByRole('application', { name: /air hockey/i });
  expect(game).toHaveFocus();
  expect(screen.getByText('You 0 : 0 FPGA')).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'Electronic Air-Hockey Project (CS303)' })).not.toBeInTheDocument();

  fireEvent.keyDown(game, { key: 'Escape' });
  expect(screen.queryByRole('application', { name: /air hockey/i })).not.toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Electronic Air-Hockey Project (CS303)' })).toBeInTheDocument();
});

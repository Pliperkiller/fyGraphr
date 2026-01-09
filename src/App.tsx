import { TradingChart } from './components';
import { ErrorBoundary } from './ErrorBoundary';
import './styles/globals.css';

function App() {
  return (
    <ErrorBoundary>
      <div className="app">
        <TradingChart />
      </div>
    </ErrorBoundary>
  );
}

export default App;

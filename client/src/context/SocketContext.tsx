import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
});

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { user, profile } = useAuth();

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const newSocket = io(socketUrl, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      timeout: 5000,
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => setIsConnected(false));
    
    newSocket.on('server:force_refresh', () => {
      console.log('Server commanded a forced refresh!');
      window.location.reload();
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  // Separate effect: identify the user whenever auth resolves or changes without tearing down the socket
  useEffect(() => {
    if (socket && isConnected && user?.email) {
      socket.emit('auth:identify', {
        email: user.email,
        isAdmin: profile?.is_admin || false,
        avatar: localStorage.getItem('mmi-user-avatar') || undefined,
      });
    }
  }, [socket, isConnected, user?.email, profile?.is_admin]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocketContext() {
  return useContext(SocketContext);
}

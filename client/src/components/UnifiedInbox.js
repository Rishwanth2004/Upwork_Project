import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import socketService from '../services/socketService';
import { useAuth } from '../contexts/AuthContext';
import AdminPanel from './AdminPanel';
import {
  Layout,
  Card,
  Tabs,
  List,
  Avatar,
  Badge,
  Button,
  Form,
  Input,
  Typography,
  Space,
  Tag,
  Row,
  Col,
  message,
  Spin,
  Empty
} from 'antd';
import {
  MessageOutlined,
  MailOutlined,
  InstagramOutlined,
  SendOutlined,
  ClockCircleOutlined
} from '@ant-design/icons';
import './UnifiedInbox.css';

const { Header, Content } = Layout;
const { Title, Text } = Typography;
const { TextArea } = Input;

const UnifiedInbox = () => {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState('all');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyForm] = Form.useForm();
  const [typingUsers, setTypingUsers] = useState({});
  const typingTimeoutRef = useRef({});
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  const tabs = [
    { 
      key: 'all', 
      label: 'All Messages', 
      icon: <MessageOutlined />, 
      color: '#1890ff' 
    },
    { 
      key: 'whatsapp', 
      label: 'WhatsApp', 
      icon: <MessageOutlined />, 
      color: '#25D366' 
    },
    { 
      key: 'instagram', 
      label: 'Instagram', 
      icon: <InstagramOutlined />, 
      color: '#E4405F' 
    },
    { 
      key: 'email', 
      label: 'Email', 
      icon: <MailOutlined />, 
      color: '#4285F4' 
    }
  ];

  // Socket event handlers
  const handleNewMessage = (newMessage) => {
    setMessages(prevMessages => {
      // Check if message already exists to avoid duplicates
      const exists = prevMessages.some(msg => msg.id === newMessage.id);
      if (exists) return prevMessages;
      
      // Add new message and sort by timestamp
      return [...prevMessages, newMessage].sort((a, b) => 
        new Date(b.timestamp) - new Date(a.timestamp)
      );
    });
  };

  const handleMessageSent = (sentMessage) => {
    setMessages(prevMessages => {
      const exists = prevMessages.some(msg => msg.id === sentMessage.id);
      if (exists) return prevMessages;
      
      return [...prevMessages, sentMessage].sort((a, b) => 
        new Date(b.timestamp) - new Date(a.timestamp)
      );
    });
  };

  const handleUserTyping = (data) => {
    setTypingUsers(prev => ({
      ...prev,
      [data.threadId]: data.isTyping ? data.userId : null
    }));
  };

  const handleSocketError = (error) => {
    message.error(error.message || 'Connection error occurred');
  };

  const fetchMessages = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/messages${activeTab !== 'all' ? `?platform=${activeTab}` : ''}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error);
      message.error('Failed to fetch messages');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    if (token) {
      // Connect to socket
      socketService.connect(token);
      
      // Set up socket event listeners
      socketService.on('new_message', handleNewMessage);
      socketService.on('message_sent', handleMessageSent);
      socketService.on('user_typing', handleUserTyping);
      socketService.on('error', handleSocketError);
      
      fetchMessages();
    }

    return () => {
      // Clean up socket listeners
      socketService.off('new_message', handleNewMessage);
      socketService.off('message_sent', handleMessageSent);
      socketService.off('user_typing', handleUserTyping);
      socketService.off('error', handleSocketError);
    };
  }, [activeTab, token, fetchMessages]);

  const handleReply = async (values) => {
    try {
      const replyData = {
        platform: replyingTo.platform,
        content: {
          text: values.message,
          subject: values.subject || null,
        },
        threadId: replyingTo.threadId,
        recipient: {
          name: replyingTo.sender.name,
          id: replyingTo.sender.id,
        }
      };
      
      // Send via socket for real-time updates
      socketService.sendMessage(replyData);
      
      message.success('Reply sent successfully!');
      replyForm.resetFields();
      setReplyingTo(null);
    } catch (error) {
      console.error('Error sending reply:', error);
      message.error('Failed to send reply');
    }
  };

  const startReply = (message) => {
    setReplyingTo(message);
    replyForm.setFieldsValue({
      message: '',
      subject: message.platform === 'email' ? `Re: ${message.content?.subject || 'No Subject'}` : ''
    });
  };

  // Typing indicator handlers
  const handleTypingStart = (threadId) => {
    socketService.startTyping(threadId);
    
    // Clear existing timeout
    if (typingTimeoutRef.current[threadId]) {
      clearTimeout(typingTimeoutRef.current[threadId]);
    }
    
    // Set timeout to stop typing
    typingTimeoutRef.current[threadId] = setTimeout(() => {
      socketService.stopTyping(threadId);
    }, 3000);
  };

  const handleTypingStop = (threadId) => {
    socketService.stopTyping(threadId);
    
    if (typingTimeoutRef.current[threadId]) {
      clearTimeout(typingTimeoutRef.current[threadId]);
      delete typingTimeoutRef.current[threadId];
    }
  };

  const cancelReply = () => {
    setReplyingTo(null);
    replyForm.resetFields();
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      return `${Math.floor(diffInHours * 60)}m ago`;
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const getUnreadCount = (platform) => {
    if (platform === 'all') {
      return messages.filter(msg => !msg.read).length;
    }
    return messages.filter(msg => msg.platform === platform && !msg.read).length;
  };

  // Group messages by thread for conversation view
  const groupMessagesByThread = (messageList) => {
    const threadMap = new Map();
    
    messageList.forEach(msg => {
      const threadId = msg.threadId || msg.id;
      if (!threadMap.has(threadId)) {
        threadMap.set(threadId, {
          threadId,
          platform: msg.platform,
          messages: [],
          latestMessage: msg,
          unreadCount: 0
        });
      }
      
      const thread = threadMap.get(threadId);
      thread.messages.push(msg);
      
      // Update latest message if this one is newer
      if (new Date(msg.timestamp) > new Date(thread.latestMessage.timestamp)) {
        thread.latestMessage = msg;
      }
      
      // Count unread messages
      if (!msg.read) {
        thread.unreadCount++;
      }
    });
    
    // Sort messages within each thread by timestamp
    threadMap.forEach(thread => {
      thread.messages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    });
    
    return Array.from(threadMap.values()).sort((a, b) => 
      new Date(b.latestMessage.timestamp) - new Date(a.latestMessage.timestamp)
    );
  };

  const filteredMessages = activeTab === 'all' 
    ? messages 
    : messages.filter(msg => msg.platform === activeTab);
    
  const conversationThreads = groupMessagesByThread(filteredMessages);

  const getPlatformColor = (platform) => {
    const platformConfig = tabs.find(tab => tab.key === platform);
    return platformConfig ? platformConfig.color : '#1890ff';
  };

  const tabItems = tabs.map(tab => ({
    key: tab.key,
    label: (
      <Badge count={getUnreadCount(tab.key)} size="small" offset={[10, 0]}>
        <Space>
          {tab.icon}
          {tab.label}
        </Space>
      </Badge>
    ),
  }));

  return (
    <Layout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      <Header style={{ 
        background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)',
        padding: '0 24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          height: '100%',
          color: 'white'
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <MessageOutlined style={{ fontSize: '24px', marginRight: '16px' }} />
            <Title level={3} style={{ color: 'white', margin: 0 }}>
              Unified Inbox
            </Title>
            <Text style={{ color: 'rgba(255,255,255,0.8)', marginLeft: '16px' }}>
              Manage all your messages in one place
            </Text>
          </div>
          {user && (
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <Avatar 
                src={user.avatar} 
                style={{ marginRight: '8px' }}
              >
                {user.firstName?.charAt(0)}{user.lastName?.charAt(0)}
              </Avatar>
              <Text style={{ color: 'white', marginRight: '16px' }}>
                {user.firstName} {user.lastName}
              </Text>
              <Button 
                type="text" 
                style={{ color: 'white', border: '1px solid rgba(255,255,255,0.3)' }}
                onClick={() => setShowAdminPanel(!showAdminPanel)}
              >
                Admin Panel
              </Button>
            </div>
          )}
        </div>
      </Header>

      <Content style={{ padding: '24px' }}>
        {showAdminPanel ? (
          <AdminPanel />
        ) : (
          <Row gutter={[24, 24]}>
            <Col xs={24}>
            <Card 
              title={
                <Space>
                  <MessageOutlined />
                  {activeTab === 'all' ? 'All Messages' : `${tabs.find(t => t.key === activeTab)?.label} Messages`}
                  <Badge count={conversationThreads.length} style={{ backgroundColor: '#52c41a' }} />
                </Space>
              }
              style={{ height: '100%' }}
            >
              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
                style={{ marginBottom: '16px' }}
              />
              
              <Spin spinning={loading}>
                {conversationThreads.length === 0 ? (
                  <Empty 
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No messages found"
                  />
                ) : (
                  <List
                    dataSource={conversationThreads}
                    renderItem={(thread) => (
                      <div key={thread.threadId}>
                        {/* Main Message */}
                        <List.Item
                          style={{
                            background: thread.unreadCount > 0 ? '#f6ffed' : 'transparent',
                            borderLeft: thread.unreadCount > 0 ? `4px solid ${getPlatformColor(thread.platform)}` : '4px solid transparent',
                            padding: '16px',
                            borderRadius: '8px',
                            marginBottom: '8px',
                            border: '1px solid #f0f0f0'
                          }}
                          actions={[
                            <Button 
                              type="link" 
                              icon={<SendOutlined />}
                              onClick={() => startReply(thread.latestMessage)}
                              style={{ color: getPlatformColor(thread.platform) }}
                              className="reply-button"
                            >
                              Reply
                            </Button>
                          ]}
                        >
                          <List.Item.Meta
                            avatar={
                              <Badge 
                                count={thread.unreadCount}
                                color={getPlatformColor(thread.platform)}
                                offset={[-5, 5]}
                              >
                                <Avatar src={thread.latestMessage.avatar} size={48} />
                              </Badge>
                            }
                            title={
                              <Space>
                                <Text strong>{thread.latestMessage.sender?.name || (typeof thread.latestMessage.sender === 'string' ? thread.latestMessage.sender : 'Unknown')}</Text>
                                <Tag color={getPlatformColor(thread.platform)}>
                                  {thread.platform}
                                </Tag>
                                {thread.unreadCount > 0 && <Badge status="processing" />}
                                <Text type="secondary" style={{ fontSize: '12px' }}>
                                  {thread.messages.length} message{thread.messages.length > 1 ? 's' : ''}
                                </Text>
                              </Space>
                            }
                            description={
                              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                                {thread.latestMessage.content?.subject && (
                                  <Text strong style={{ color: '#1890ff' }}>
                                    {thread.latestMessage.content.subject}
                                  </Text>
                                )}
                                <Text>{thread.latestMessage.content?.text || thread.latestMessage.message}</Text>
                                <Space>
                                  <ClockCircleOutlined style={{ color: '#999' }} />
                                  <Text type="secondary" style={{ fontSize: '12px' }}>
                                    {formatTimestamp(thread.latestMessage.timestamp)}
                                  </Text>
                                </Space>
                                {/* Typing indicator */}
                                {typingUsers[thread.threadId] && (
                                  <Text type="secondary" style={{ fontSize: '12px', fontStyle: 'italic' }}>
                                    Someone is typing...
                                  </Text>
                                )}
                              </Space>
                            }
                          />
                        </List.Item>
                        
                        {/* Show conversation thread if there are multiple messages */}
                        {thread.messages.length > 1 && (
                          <div style={{ 
                            marginLeft: '56px', 
                            marginTop: '-8px', 
                            marginBottom: '16px',
                            padding: '8px 12px',
                            background: '#f5f5f5',
                            borderRadius: '8px',
                            border: '1px solid #d9d9d9'
                          }}>
                            <Text type="secondary" style={{ fontSize: '12px', marginBottom: '8px', display: 'block' }}>
                              Conversation ({thread.messages.length} messages):
                            </Text>
                            {thread.messages.slice(0, 3).map((msg, index) => (
                              <div key={msg.id} style={{ 
                                marginBottom: '4px',
                                padding: '4px 8px',
                                background: msg.sender?.id === user?._id ? '#e6f7ff' : '#fff',
                                borderRadius: '4px',
                                border: msg.sender?.id === user?._id ? '1px solid #91d5ff' : '1px solid #d9d9d9'
                              }}>
                                <Space>
                                  <Text style={{ fontSize: '11px', fontWeight: 'bold' }}>
                                    {msg.sender?.name || (typeof msg.sender === 'string' ? msg.sender : 'Unknown')}:
                                  </Text>
                                  <Text style={{ fontSize: '11px' }}>
                                    {msg.content?.text || msg.message}
                                  </Text>
                                  <Text type="secondary" style={{ fontSize: '10px' }}>
                                    {formatTimestamp(msg.timestamp)}
                                  </Text>
                                </Space>
                              </div>
                            ))}
                            {thread.messages.length > 3 && (
                              <Text type="secondary" style={{ fontSize: '11px', fontStyle: 'italic' }}>
                                ... and {thread.messages.length - 3} more messages
                              </Text>
                            )}
                          </div>
                        )}


                        {/* Reply Form */}
                        {replyingTo && replyingTo.threadId === thread.threadId && (
                          <Card 
                            size="small" 
                            className="reply-form-container"
                            style={{ 
                              background: '#fafafa',
                              border: `1px solid ${getPlatformColor(thread.platform)}`
                            }}
                            title={
                              <Space>
                                <SendOutlined style={{ color: getPlatformColor(thread.platform) }} />
                                <Text>Reply to {thread.latestMessage.sender?.name || (typeof thread.latestMessage.sender === 'string' ? thread.latestMessage.sender : 'Unknown')}</Text>
                              </Space>
                            }
                            extra={
                              <Button 
                                type="text" 
                                size="small" 
                                onClick={cancelReply}
                              >
                                Cancel
                              </Button>
                            }
                          >
                            <Form
                              form={replyForm}
                              layout="vertical"
                              onFinish={handleReply}
                              size="small"
                            >
                              {thread.platform === 'email' && (
                                <Form.Item
                                  name="subject"
                                  label="Subject"
                                  rules={[{ required: true, message: 'Please enter subject!' }]}
                                >
                                  <Input placeholder="Enter subject" />
                                </Form.Item>
                              )}

                              <Form.Item
                                name="message"
                                label="Your Reply"
                                rules={[{ required: true, message: 'Please enter your reply!' }]}
                              >
                                <TextArea 
                                  rows={3} 
                                  placeholder="Type your reply here..."
                                  showCount
                                  maxLength={500}
                                  onChange={(e) => {
                                    if (e.target.value.length > 0) {
                                      handleTypingStart(thread.threadId);
                                    } else {
                                      handleTypingStop(thread.threadId);
                                    }
                                  }}
                                  onBlur={() => handleTypingStop(thread.threadId)}
                                />
                              </Form.Item>

                              <Form.Item style={{ marginBottom: 0 }}>
                                <Space>
                                  <Button 
                                    type="primary" 
                                    htmlType="submit" 
                                    icon={<SendOutlined />}
                                    style={{ 
                                      background: getPlatformColor(thread.platform),
                                      borderColor: getPlatformColor(thread.platform)
                                    }}
                                  >
                                    Send Reply
                                  </Button>
                                  <Button onClick={cancelReply}>
                                    Cancel
                                  </Button>
                                </Space>
                              </Form.Item>
                            </Form>
                          </Card>
                        )}
                      </div>
                    )}
                  />
                )}
              </Spin>
            </Card>
          </Col>
        </Row>
        )}
      </Content>
    </Layout>
  );
};

export default UnifiedInbox;

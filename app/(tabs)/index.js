import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, RefreshControl, Alert, Image, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, MapPin, Users, TrendingUp, CircleCheck as CheckCircle, Trophy, MessageSquare, Star, Activity, Zap, Target, Award, ChevronLeft, ChevronRight, Menu } from 'lucide-react-native';
import { getCurrentUser, getUserProfile, getIssues, getPosts, getTenders, getUserBids, getUserNotifications, getLeaderboard, getUserIssues } from '../../lib/supabase';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [stats, setStats] = useState({
    totalIssues: 0,
    resolvedIssues: 0,
    pendingIssues: 0,
    myIssues: 0,
    communityPosts: 0,
    activeTenders: 0,
    myBids: 0,
    points: 0,
    rank: '-',
    responseTime: '0 days',
  });
  const [recentActivity, setRecentActivity] = useState([]);

  // Photo carousel data
  const carouselImages = [
    { 
      id: 1, 
      url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=400&h=200&fit=crop&crop=center',
      title: 'Smart City Initiative',
      desc: 'Building tomorrow'
    },
    { 
      id: 2, 
      url: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400&h=200&fit=crop&crop=center',
      title: 'Community Progress',
      desc: 'Together we grow'
    },
    { 
      id: 3, 
      url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=200&fit=crop&crop=center',
      title: 'Infrastructure Growth',
      desc: 'Modern solutions'
    },
    { 
      id: 4, 
      url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&h=200&fit=crop&crop=center',
      title: 'Urban Development',
      desc: 'Future ready'
    },
  ];

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % carouselImages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const { user: currentUser, error: userError } = await getCurrentUser();
      if (userError) throw userError;
      if (!currentUser) throw new Error('User not signed in');
      setUser(currentUser);

      const { data: profileData, error: profileError } = await getUserProfile(currentUser.id);
      if (profileError) throw profileError;
      setProfile(profileData);

      await Promise.all([
        loadIssuesData(currentUser.id),
        loadCommunityData(),
        loadTendersData(currentUser.id, profileData?.user_type),
        loadNotifications(currentUser.id),
        loadLeaderboardStats(currentUser.id)
      ]);

    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const loadLeaderboardStats = async (userId) => {
    try {
      const { data: leaderboardData, error } = await getLeaderboard('month');
      if (error) throw error;

      const sorted = (leaderboardData || []).sort((a, b) => (b.total_score ?? 0) - (a.total_score ?? 0));
      const currentUserStats = sorted.find(u => u.id === userId) || {};
      const rank = sorted.findIndex(u => u.id === userId) + 1 || '-';
      const points = currentUserStats.total_score || 0;
      const myIssues = currentUserStats.issues_reported || 0;

      setStats(prev => ({ ...prev, points, rank, myIssues }));
    } catch (error) {
      console.error('Error loading leaderboard stats:', error);
    }
  };

  const loadIssuesData = async (userId) => {
    try {
      const { data: allIssues, error } = await getIssues();
      if (error) throw error;

      const totalIssues = allIssues?.length || 0;
      const resolvedIssues = allIssues?.filter(i => i.status === 'resolved').length || 0;
      const pendingIssues = allIssues?.filter(i => i.status === 'pending').length || 0;

      const resolvedWithDates = allIssues?.filter(i => i.status === 'resolved' && i.resolved_at && i.created_at) || [];
      let avgResponseTime = '0 days';
      if (resolvedWithDates.length > 0) {
        const totalDays = resolvedWithDates.reduce((sum, issue) => {
          const created = new Date(issue.created_at);
          const resolved = new Date(issue.resolved_at);
          return sum + Math.ceil((resolved - created) / (1000 * 60 * 60 * 24));
        }, 0);
        avgResponseTime = `${Math.round(totalDays / resolvedWithDates.length)} days`;
      }

      setStats(prev => ({
        ...prev,
        totalIssues,
        resolvedIssues,
        pendingIssues,
        responseTime: avgResponseTime,
      }));

      const recentIssues = allIssues?.slice(0, 5).map(issue => ({
        id: issue.id,
        type: 'issue',
        title: issue.title,
        status: issue.status,
        time: getTimeAgo(issue.created_at),
        icon: getIssueIcon(issue.category),
        color: getStatusColor(issue.status),
      })) || [];
      setRecentActivity(prev => [...prev, ...recentIssues]);

    } catch (error) {
      console.error('Error loading issues data:', error);
    }
  };

  const loadCommunityData = async () => {
    try {
      const { data: posts, error } = await getPosts();
      if (error) throw error;
      setStats(prev => ({ ...prev, communityPosts: posts?.length || 0 }));

      const recentPosts = posts?.slice(0, 3).map(post => ({
        id: post.id,
        type: 'post',
        title: post.content.substring(0, 50) + '...',
        status: 'active',
        time: getTimeAgo(post.created_at),
        icon: '💬',
        color: '#7C3AED',
      })) || [];
      setRecentActivity(prev => [...prev, ...recentPosts]);
    } catch (error) {
      console.error('Error loading community data:', error);
    }
  };

  const loadTendersData = async (userId, userType) => {
    try {
      const { data: tenders, error } = await getTenders();
      if (error) throw error;

      setStats(prev => ({ ...prev, activeTenders: tenders?.filter(t => t.status === 'available').length || 0 }));

      if (userType === 'tender') {
        const { data: bids, error: bidsError } = await getUserBids();
        if (!bidsError) {
          const activeBids = bids?.filter(b => b.status === 'submitted').length || 0;
          const wonBids = bids?.filter(b => b.status === 'accepted').length || 0;
          setStats(prev => ({ 
            ...prev, 
            myBids: activeBids,
            wonContracts: wonBids
          }));
        }
      }
    } catch (error) {
      console.error('Error loading tenders data:', error);
    }
  };

  const loadNotifications = async (userId) => {
    try {
      const { data, error } = await getUserNotifications();
      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const getTimeAgo = (dateString) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));
    if (diffInHours < 1) return 'now';
    if (diffInHours < 24) return `${diffInHours}h`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d`;
    return `${Math.floor(diffInDays / 7)}w`;
  };

  const getIssueIcon = (category) => {
    const icons = { roads: '🛣️', utilities: '⚡', environment: '🌱', safety: '🚨', parks: '🌳', other: '📋' };
    return icons[category] || '📋';
  };

  const getStatusColor = (status) => {
    const colors = { 
      pending: '#F59E0B', 
      acknowledged: '#3B82F6', 
      in_progress: '#8B5CF6', 
      resolved: '#10B981', 
      closed: '#6B7280', 
      rejected: '#EF4444' 
    };
    return colors[status] || '#6B7280';
  };

  const unreadNotifications = notifications.filter(n => !n.is_read).length;

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % carouselImages.length);
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + carouselImages.length) % carouselImages.length);
  };

  const onRefresh = async () => { 
    setRefreshing(true); 
    await loadData(); 
    setRefreshing(false); 
  };

  if (loading) {
    return (
      <LinearGradient 
        colors={['#DBEAFE', '#EFF6FF', '#F8FAFC']} 
        style={styles.loadingContainer}
      >
        <View style={styles.loadingSpinner}>
          <Activity size={24} color="#2563EB" />
        </View>
        <Text style={styles.loadingText}>Loading...</Text>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2C1810" />
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.masthead}>
          <LinearGradient
            colors={['#2C1810', '#8B4513', '#D2B48C']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.mastheadGradient}
          >
            <View style={styles.mastheadContent}>
              <View style={styles.mastheadHeader}>
                <TouchableOpacity style={styles.menuButton}>
                  <Menu size={24} color="#F5F5DC" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.notificationButton}>
                  <Bell size={20} color="#F5F5DC" />
                  {unreadNotifications > 0 && (
                    <View style={styles.notificationBadge}>
                      <Text style={styles.notificationText}>{unreadNotifications}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
              
              <View style={styles.titleSection}>
                <Text style={styles.cityLabel}>CIVIC DASHBOARD</Text>
                <Text style={styles.mainTitle}>
                  {getGreeting().toUpperCase()},{'\n'}
                  <Text style={styles.userName}>{profile?.full_name?.split(' ')[0]?.toUpperCase() || 'CITIZEN'}</Text>
                </Text>
                <View style={styles.userTypeBadge}>
                  <Text style={styles.userTypeText}>
                    {getUserTypeDisplay(profile?.user_type).toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* Urban Development Banner - Magazine Cover Style */}
        <View style={styles.urbanBanner}>
          <View style={styles.urbanBannerContainer}>
            <Image 
              source={{ uri: carouselImages[currentImageIndex].url }}
              style={styles.urbanBannerImage}
            />
            <LinearGradient
              colors={['rgba(44, 24, 16, 0.8)', 'rgba(44, 24, 16, 0.4)', 'transparent']}
              style={styles.urbanBannerOverlay}
            >
              <View style={styles.urbanBannerContent}>
                <Text style={styles.urbanBannerCategory}>URBAN DEVELOPMENT</Text>
                <Text style={styles.urbanBannerTitle}>
                  {carouselImages[currentImageIndex].title}
                </Text>
                <Text style={styles.urbanBannerSubtitle}>
                  {carouselImages[currentImageIndex].desc}
                </Text>
              </View>
              <View style={styles.urbanBannerControls}>
                <TouchableOpacity onPress={prevImage} style={styles.urbanBannerBtn}>
                  <ChevronLeft size={18} color="#F5F5DC" />
                </TouchableOpacity>
                <TouchableOpacity onPress={nextImage} style={styles.urbanBannerBtn}>
                  <ChevronRight size={18} color="#F5F5DC" />
                </TouchableOpacity>
              </View>
            </LinearGradient>
            <View style={styles.urbanBannerDots}>
              {carouselImages.map((_, index) => (
                <View 
                  key={index}
                  style={[
                    styles.urbanDot, 
                    index === currentImageIndex && styles.urbanActiveDot
                  ]} 
                />
              ))}
            </View>
          </View>
        </View>

        {/* Asymmetrical Stats Cards */}
        <View style={styles.statsGrid}>
          {/* Large Issues Card - Diagonal */}
          <View style={[styles.statCardLarge, styles.diagonalCard]}>
            <View style={styles.statCardHeader}>
              <Text style={styles.statCardCategory}>CIVIC ENGAGEMENT</Text>
              <MapPin size={20} color="#8B4513" />
            </View>
            <Text style={styles.statCardNumber}>{stats.myIssues}</Text>
            <Text style={styles.statCardLabel}>ISSUES{'\n'}REPORTED</Text>
            <View style={styles.statCardAccent} />
          </View>

          {/* Staggered smaller cards */}
          <View style={styles.smallCardsContainer}>
            <View style={[styles.statCardSmall, styles.staggeredCard1]}>
              <Text style={styles.smallCardNumber}>#{stats.rank}</Text>
              <Text style={styles.smallCardLabel}>COMMUNITY{'\n'}RANK</Text>
              <Trophy size={16} color="#2C1810" />
            </View>
            
            <View style={[styles.statCardSmall, styles.staggeredCard2]}>
              <Text style={styles.smallCardNumber}>{stats.points}</Text>
              <Text style={styles.smallCardLabel}>CIVIC{'\n'}POINTS</Text>
              <Star size={16} color="#8B4513" />
            </View>
          </View>

          {/* Resolved Issues - Overlapping */}
          <View style={[styles.statCardMedium, styles.overlappingCard]}>
            <View style={styles.resolvedCardContent}>
              <CheckCircle size={24} color="#2C5530" />
              <Text style={styles.resolvedCardNumber}>{stats.resolvedIssues}</Text>
              <Text style={styles.resolvedCardLabel}>RESOLVED</Text>
            </View>
            <View style={styles.resolvedCardBg} />
          </View>
        </View>

        {/* Editorial Impact Section */}
        <View style={styles.editorialSection}>
          <View style={styles.editorialHeader}>
            <Text style={styles.editorialTitle}>COMMUNITY{'\n'}IMPACT</Text>
            <View style={styles.editorialLine} />
          </View>
          
          <View style={styles.impactCardsContainer}>
            <View style={styles.impactCardPrimary}>
              <Text style={styles.impactPrimaryNumber}>{stats.totalIssues}</Text>
              <Text style={styles.impactPrimaryLabel}>TOTAL{'\n'}ISSUES</Text>
              <View style={styles.impactPrimaryIcon}>
                <TrendingUp size={20} color="#2C5530" />
              </View>
            </View>
            
            <View style={styles.impactCardsSecondary}>
              <View style={styles.impactCardSecondary}>
                <Text style={styles.impactSecondaryNumber}>
                  {stats.totalIssues > 0 ? Math.round((stats.resolvedIssues / stats.totalIssues) * 100) : 0}%
                </Text>
                <Text style={styles.impactSecondaryLabel}>RESOLUTION</Text>
                <Zap size={14} color="#8B4513" />
              </View>
              
              <View style={styles.impactCardSecondary}>
                <Text style={styles.impactSecondaryNumber}>{stats.responseTime}</Text>
                <Text style={styles.impactSecondaryLabel}>AVG RESPONSE</Text>
                <Activity size={14} color="#2C1810" />
              </View>
            </View>
          </View>
        </View>

        {/* Editorial Activity Section */}
        <View style={styles.editorialActivitySection}>
          <View style={styles.activityHeader}>
            <View style={styles.activityTitleContainer}>
              <Text style={styles.activityTitle}>RECENT{'\n'}ACTIVITY</Text>
              <View style={styles.activityAccent} />
            </View>
            <TouchableOpacity style={styles.seeAllButton} onPress={() => router.push('/user-reports')}>
              <Text style={styles.seeAllText}>VIEW ALL</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.editorialActivityList}>
            {recentActivity.slice(0, 4).map((activity, index) => (
              <TouchableOpacity 
                key={`${activity.type}-${activity.id}-${index}`} 
                style={[styles.editorialActivityItem, { transform: [{ rotate: `${(index % 2 === 0 ? -1 : 1) * 0.5}deg` }] }]}
              >
                <View style={styles.editorialActivityContent}>
                  <Text style={styles.editorialActivityTitle} numberOfLines={1}>
                    {activity.title}
                  </Text>
                  <Text style={styles.editorialActivityTime}>{activity.time}</Text>
                  <View style={[styles.editorialActivityStatus, { backgroundColor: activity.color }]} />
                </View>
                <Text style={styles.editorialActivityIcon}>{activity.icon}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Editorial Quick Actions */}
        <View style={styles.editorialActionsSection}>
          <View style={styles.actionsHeader}>
            <Text style={styles.actionsTitle}>QUICK{'\n'}ACTIONS</Text>
            <View style={styles.actionsTitleLine} />
          </View>
          <View style={styles.editorialActionsGrid}>
            {[
              { icon: MapPin, label: 'REPORT\nISSUE', color: '#8B4513', bg: '#F5E6D3' },
              { icon: TrendingUp, label: 'VIEW\nANALYTICS', color: '#2C5530', bg: '#E8F5E8' },
              { icon: Users, label: 'JOIN\nCOMMUNITY', color: '#2C1810', bg: '#F0E6D2' },
              { icon: MessageSquare, label: 'SEND\nFEEDBACK', color: '#8B4513', bg: '#F5E6D3' },
            ].map((action, index) => {
              const IconComponent = action.icon;
              return (
                <TouchableOpacity 
                  key={index} 
                  style={[
                    styles.editorialActionCard, 
                    { backgroundColor: action.bg },
                    index % 2 === 0 ? styles.actionCardLeft : styles.actionCardRight
                  ]}
                >
                  <View style={styles.editorialActionContent}>
                    <IconComponent size={20} color={action.color} />
                    <Text style={[styles.editorialActionLabel, { color: action.color }]}>
                      {action.label}
                    </Text>
                  </View>
                  <View style={[styles.editorialActionAccent, { backgroundColor: action.color }]} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Contractor Dashboard */}
        {profile?.user_type === 'tender' && (
          <View style={styles.contractorSection}>
            <Text style={styles.sectionTitle}>Contractor Hub</Text>
            <View style={styles.contractorCards}>
              <View style={styles.contractorCard}>
                <View style={[styles.contractorIcon, { backgroundColor: '#3B82F6' }]}>
                  <Target size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.contractorNumber}>{stats.activeTenders}</Text>
                <Text style={styles.contractorLabel}>Active Tenders</Text>
              </View>
              
              <View style={styles.contractorCard}>
                <View style={[styles.contractorIcon, { backgroundColor: '#10B981' }]}>
                  <Award size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.contractorNumber}>{stats.myBids}</Text>
                <Text style={styles.contractorLabel}>My Bids</Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    </View>
  );
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
};

const getUserTypeDisplay = (userType) => {
  switch (userType) {
    case 'admin': return 'Admin';
    case 'area_super_admin': return 'Area Admin';
    case 'department_admin': return 'Dept Admin';
    case 'tender': return 'Contractor';
    default: return 'Citizen';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5DC', // Beige background
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingSpinner: {
    width: 48,
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  masthead: {
    marginBottom: 0,
  },
  mastheadGradient: {
    paddingTop: 50,
    paddingBottom: 40,
    paddingHorizontal: 24,
  },
  mastheadContent: {
    gap: 24,
  },
  mastheadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  menuButton: {
    width: 44,
    height: 44,
    backgroundColor: 'rgba(245, 245, 220, 0.2)',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 220, 0.3)',
  },
  notificationButton: {
    position: 'relative',
    width: 44,
    height: 44,
    backgroundColor: 'rgba(245, 245, 220, 0.2)',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 220, 0.3)',
  },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#8B4513',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationText: {
    color: '#F5F5DC',
    fontSize: 10,
    fontWeight: '600',
  },
  titleSection: {
    gap: 8,
  },
  cityLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#F5F5DC',
    letterSpacing: 2,
    opacity: 0.8,
  },
  mainTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#F5F5DC',
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  userName: {
    fontSize: 28,
    fontWeight: '900',
    color: '#D2B48C',
  },
  userTypeBadge: {
    backgroundColor: 'rgba(245, 245, 220, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 220, 0.3)',
  },
  userTypeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F5F5DC',
    letterSpacing: 1,
  },
  urbanBanner: {
    marginHorizontal: -24, // Bleed to edges
    marginBottom: 32,
  },
  urbanBannerContainer: {
    position: 'relative',
    height: 240,
    overflow: 'hidden',
  },
  urbanBannerImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  urbanBannerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    padding: 24,
  },
  urbanBannerContent: {
    marginBottom: 20,
  },
  urbanBannerCategory: {
    fontSize: 11,
    fontWeight: '900',
    color: '#F5F5DC',
    letterSpacing: 2,
    marginBottom: 4,
    opacity: 0.9,
  },
  urbanBannerTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#F5F5DC',
    lineHeight: 32,
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  urbanBannerSubtitle: {
    fontSize: 14,
    color: '#D2B48C',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  urbanBannerControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'absolute',
    top: 24,
    right: 24,
    gap: 8,
  },
  urbanBannerBtn: {
    backgroundColor: 'rgba(245, 245, 220, 0.2)',
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 220, 0.3)',
  },
  urbanBannerDots: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    flexDirection: 'row',
    gap: 8,
  },
  urbanDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(245, 245, 220, 0.4)',
  },
  urbanActiveDot: {
    backgroundColor: '#F5F5DC',
    width: 24,
  },
  statsGrid: {
    paddingHorizontal: 24,
    marginBottom: 40,
    position: 'relative',
  },
  statCardLarge: {
    backgroundColor: '#2C1810',
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  diagonalCard: {
    transform: [{ rotate: '-2deg' }],
    marginHorizontal: 8,
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  statCardCategory: {
    fontSize: 10,
    fontWeight: '900',
    color: '#D2B48C',
    letterSpacing: 1.5,
  },
  statCardNumber: {
    fontSize: 48,
    fontWeight: '900',
    color: '#F5F5DC',
    lineHeight: 48,
    marginBottom: 8,
  },
  statCardLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D2B48C',
    letterSpacing: 1,
    lineHeight: 16,
  },
  statCardAccent: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 4,
    height: '100%',
    backgroundColor: '#8B4513',
  },
  smallCardsContainer: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  statCardSmall: {
    flex: 1,
    backgroundColor: '#F5F5DC',
    borderRadius: 16,
    padding: 20,
    position: 'relative',
    borderWidth: 2,
    borderColor: '#E6D7C3',
  },
  staggeredCard1: {
    transform: [{ rotate: '1deg' }],
    marginTop: -8,
  },
  staggeredCard2: {
    transform: [{ rotate: '-1deg' }],
    marginTop: 8,
  },
  smallCardNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: '#2C1810',
    marginBottom: 8,
  },
  smallCardLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#8B4513',
    letterSpacing: 0.5,
    lineHeight: 12,
    marginBottom: 12,
  },
  statCardMedium: {
    position: 'relative',
    height: 120,
  },
  overlappingCard: {
    transform: [{ rotate: '1.5deg' }],
    marginTop: -40,
    marginLeft: 40,
    marginRight: 20,
  },
  resolvedCardContent: {
    backgroundColor: '#2C5530',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 2,
    gap: 8,
  },
  resolvedCardBg: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: -8,
    bottom: -8,
    backgroundColor: '#E8F5E8',
    borderRadius: 18,
    zIndex: 1,
  },
  resolvedCardNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: '#F5F5DC',
  },
  resolvedCardLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#D2F4D6',
    letterSpacing: 1,
  },
  editorialSection: {
    paddingHorizontal: 24,
    marginBottom: 40,
  },
  editorialHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 24,
    gap: 16,
  },
  editorialTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#2C1810',
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  editorialLine: {
    flex: 1,
    height: 3,
    backgroundColor: '#8B4513',
    marginBottom: 8,
  },
  impactCardsContainer: {
    gap: 16,
  },
  impactCardPrimary: {
    backgroundColor: '#2C5530',
    borderRadius: 20,
    padding: 24,
    position: 'relative',
    transform: [{ rotate: '-1deg' }],
    marginHorizontal: 8,
  },
  impactPrimaryNumber: {
    fontSize: 56,
    fontWeight: '900',
    color: '#F5F5DC',
    lineHeight: 56,
    marginBottom: 8,
  },
  impactPrimaryLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#D2F4D6',
    letterSpacing: 1,
    lineHeight: 18,
  },
  impactPrimaryIcon: {
    position: 'absolute',
    top: 24,
    right: 24,
  },
  impactCardsSecondary: {
    flexDirection: 'row',
    gap: 12,
  },
  impactCardSecondary: {
    flex: 1,
    backgroundColor: '#F0E6D2',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E6D7C3',
  },
  impactSecondaryNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2C1810',
    marginBottom: 4,
  },
  impactSecondaryLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#8B4513',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  editorialActivitySection: {
    paddingHorizontal: 24,
    marginBottom: 40,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  activityTitleContainer: {
    position: 'relative',
  },
  activityTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2C1810',
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  activityAccent: {
    position: 'absolute',
    bottom: -4,
    left: 0,
    width: 40,
    height: 3,
    backgroundColor: '#8B4513',
  },
  seeAllButton: {
    backgroundColor: '#2C1810',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    transform: [{ rotate: '2deg' }],
  },
  seeAllText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F5F5DC',
    letterSpacing: 1,
  },
  editorialActivityList: {
    gap: 12,
  },
  editorialActivityItem: {
    backgroundColor: '#F0E6D2',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6D7C3',
    position: 'relative',
    overflow: 'hidden',
  },
  editorialActivityContent: {
    flex: 1,
  },
  editorialActivityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2C1810',
    marginBottom: 4,
  },
  editorialActivityTime: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8B4513',
    letterSpacing: 0.5,
  },
  editorialActivityStatus: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  editorialActivityIcon: {
    fontSize: 20,
    marginLeft: 12,
  },
  editorialActionsSection: {
    paddingHorizontal: 24,
    marginBottom: 40,
  },
  actionsHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 24,
    gap: 16,
  },
  actionsTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2C1810',
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  actionsTitleLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#8B4513',
    marginBottom: 6,
  },
  editorialActionsGrid: {
    gap: 16,
  },
  editorialActionCard: {
    borderRadius: 18,
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E6D7C3',
  },
  actionCardLeft: {
    transform: [{ rotate: '-1deg' }],
    marginRight: 20,
  },
  actionCardRight: {
    transform: [{ rotate: '1deg' }],
    marginLeft: 20,
  },
  editorialActionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  editorialActionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    lineHeight: 14,
  },
  editorialActionAccent: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 6,
    height: '100%',
  },
  contractorSection: {
    paddingHorizontal: 24,
    marginBottom: 40,
  },
  contractorCards: {
    flexDirection: 'row',
    gap: 16,
  },
  contractorCard: {
    flex: 1,
    backgroundColor: '#F0E6D2',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E6D7C3',
  },
  contractorIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  contractorNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: '#2C1810',
    marginBottom: 8,
  },
  contractorLabel: {
    fontSize: 10,
    color: '#8B4513',
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
});
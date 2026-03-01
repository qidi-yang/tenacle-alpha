export interface Tweet {
  text: string;
  date: string;
  isRetweet: boolean;
}

export interface GraphNode {
  id: string;
  restId?: string;
  name: string;
  group: 'pharma' | 'biotech' | 'researcher' | 'active_follower';
  role?: string;
  handle?: string;
  associated?: string;
  val?: number;
  color?: string;
  x?: number;
  y?: number;
  z?: number;
  imageUrl?: string;
  bioTags?: string[];
  joinedDate?: string;
  verified?: 'blue' | 'gold' | 'gray';
  bio?: string;
  followers?: number;
  following?: number;
  location?: string;
  website?: string;
  recentTweets?: Tweet[];
}

export interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  value?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

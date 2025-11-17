# Architecture Notes

## Multi-tenant SaaS Model
- Shared deployment serving all tenants
- Core entities: Business, User, Membership, Subscription, Feature access

## Core Modules
- Reviews: AI-powered reputation management and response workflows
- Phone Agent: Automated receptionist handling inbound/outbound calls
- Social/Reels: Content pipeline for short-form video and social posts

## Deployment Approach
- Single production deployment managing tenant isolation via application logic and data partitioning
- Central infrastructure for observability, billing, and security controls

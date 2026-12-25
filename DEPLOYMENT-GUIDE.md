# 🚀 Deployment Guide for Local Government Websites

This guide covers deploying your local government website to various platforms, with a focus on Vercel (recommended) and other alternatives.

## BetterMakati outage recovery and offline restore

Keep the better-makati team on Hobby. At the November 24, 2026 cutoff the team had used 1,006,984 CDN requests against its one-million allowance. Earlier 75% and 90% warnings went unaddressed. Vercel warned of a pause at 18:43 Manila time. Both public sites subsequently returned HTTP 402 DEPLOYMENT_DISABLED. A team-level total establishes the overage. Identifying the cause of the single-day spike still requires dated traffic breakdowns.

Review the shared 30-day Usage window, daily buckets, one- and seven-day rates, and all Hobby balances. At 50% or sustained/projected growth above 20,000 requests per day, investigate and forecast using expiring daily buckets. At 60% or a forecast of 75% within seven days, notify the owner and freeze nonessential builds and production testing. At 75% pause discretionary releases. At 90% urgently report remaining headroom, aging and recovery options. Any provider pause warning takes precedence. When current usage is unavailable, record the missing dimensions and get a dated Usage screenshot. Check each public homepage once per relevant run. Once below every limit, the owner can request manual unpause at [Vercel Help](https://vercel.com/help) with team name, current balances and measured mitigations. After restoration check both hosts and the exact production SHA.

For offline recovery, check out the release SHA and install its lockfile with `npm ci`. Run `npm run build`. Outside the build directory, retain the commit, Node/npm versions, a SHA-256 file manifest and an archive of `dist/`. Restore into an empty local directory. Verify each file against the manifest and compare the filename list. Serve assets with the production SPA fallback and exercise direct links, language selection and navigation. Keep credentials, environment files and private submissions out of the static backup. Rebuild from that SHA and compare the file manifests. The legislation index uses the normalized archive revision timestamp so unrelated builds leave its bytes stable.

December 3 offline drill on the service-guide branch restored 687 files (23,739,614 bytes). The largest asset was 4,918,733 bytes. All restored hashes matched. Navigation from concern finder to PWD ID passed in both languages on mobile and desktop. The unpatched rebuild changed only the legislation index generation timestamp. The corrected generator reproduced both full and service-search indexes across two builds, preserving all 11,355 records.

[Cloudflare Pages Free](https://developers.cloudflare.com/pages/platform/limits/) allows 20,000 files, 25 MiB per asset and 500 builds per month. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) lists a 1 GB published site and a soft 100 GB monthly bandwidth limit. The measured static files fit those size thresholds. Static copying does not restore the nine API handlers, protected civic writes, production redirects, headers or cache rules. Test behavior offline using fixtures before evaluating an authorized migration. No standby site or DNS change is authorized. Reassess availability and provider terms with the owner before activation.

## 🌟 Recommended: Deploy to Vercel

Vercel is the recommended platform for local government websites because it offers:

- Free hosting for public projects
- Automatic deployments from GitHub
- Global CDN for fast loading
- Easy custom domain setup
- Built-in analytics
- Zero configuration required

### Step 1: Prepare Your Repository

1. **Push to GitHub**

   ```bash
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

2. **Ensure your repository is public** (required for free Vercel hosting)

### Step 2: Connect to Vercel

1. **Go to [vercel.com](https://vercel.com)**
2. **Sign up/Login** with your GitHub account
3. **Click "New Project"**
4. **Import your repository**
5. **Configure project settings**

### Step 3: Configure Environment Variables

In your Vercel project dashboard:

1. **Go to Settings → Environment Variables**
2. **Add the following variables:**

```env
VITE_GOVERNMENT_NAME=Your City/Municipality Name
VITE_GOVERNMENT_TYPE=City
VITE_REGION=Region VII
VITE_PROVINCE=Cebu
VITE_WEBSITE_URL=https://your-project.vercel.app
VITE_CONTACT_EMAIL=info@your-city.gov.ph
VITE_CONTACT_PHONE=(032) 123-4567
VITE_FACEBOOK_URL=https://facebook.com/your-government
VITE_TWITTER_URL=https://twitter.com/your-government
VITE_INSTAGRAM_URL=https://instagram.com/your-government
VITE_YOUTUBE_URL=https://youtube.com/your-government
VITE_SITE_DESCRIPTION=Official website of Your City/Municipality
VITE_SITE_KEYWORDS=government, local government, services, your city
```

### Step 4: Deploy

1. **Click "Deploy"**
2. **Wait for deployment to complete** (usually 2-3 minutes)
3. **Your website will be available at** `https://your-project.vercel.app`

### Step 5: Custom Domain (Optional)

1. **Go to Settings → Domains**
2. **Add your custom domain** (e.g., `your-city.gov.ph`)
3. **Follow DNS configuration instructions**
4. **Enable SSL certificate** (automatic with Vercel)

## 🔄 Automatic Deployments

Once connected, Vercel will automatically deploy:

- **Every push to main branch** → Production deployment
- **Pull requests** → Preview deployments
- **Branch pushes** → Preview deployments

## 📊 Vercel Analytics (Optional)

1. **Go to Analytics tab** in your Vercel dashboard
2. **Enable Web Analytics** (free tier available)
3. **View visitor statistics and performance metrics**

## 🌐 Alternative Deployment Options

### Option 1: Netlify

#### Manual Deployment

```bash
# Build the project
npm run build

# Install Netlify CLI
npm install -g netlify-cli

# Deploy
netlify deploy --prod --dir=dist
```

#### Automatic Deployment

1. **Connect GitHub repository to Netlify**
2. **Set build command:** `npm run build`
3. **Set publish directory:** `dist`
4. **Add environment variables** in Netlify dashboard

### Option 2: GitHub Pages

#### Setup GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install dependencies
        run: npm ci

      - name: Build
        run: npm run build
        env:
          VITE_GOVERNMENT_NAME: ${{ secrets.GOVERNMENT_NAME }}
          VITE_GOVERNMENT_TYPE: ${{ secrets.GOVERNMENT_TYPE }}
          # Add other environment variables

      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
```

#### Configure Repository

1. **Go to Settings → Pages**
2. **Select "GitHub Actions" as source**
3. **Add secrets** for environment variables

### Option 3: Traditional Web Hosting

#### Build and Upload

```bash
# Build the project
npm run build

# Upload dist/ folder to your web server
# via FTP, cPanel, or hosting provider's file manager
```

#### Server Requirements

- **Static file hosting** (Apache, Nginx, or similar)
- **HTTPS support** (SSL certificate)
- **Custom domain** capability
- **CDN** (recommended for performance)

### Option 4: AWS S3 with Terraform

Deploy to AWS S3 using Infrastructure as Code (Terraform) for full control and scalability.

#### Prerequisites

```bash
# Install AWS CLI
brew install awscli  # macOS
# or download from https://aws.amazon.com/cli/

# Configure AWS credentials
aws configure

# Install Terraform
brew install terraform  # macOS
# or download from https://www.terraform.io/downloads
```

#### Setup and Deploy

```bash
# 1. Build your application
npm run build

# 2. Navigate to terraform directory
cd terraform

# 3. Copy example configuration
cp terraform.tfvars.example terraform.tfvars

# 4. Edit terraform.tfvars with your settings
# Required: Set a globally unique bucket_name
vi terraform.tfvars

# 5. Initialize Terraform
terraform init

# 6. Preview changes
terraform plan

# 7. Deploy to AWS
terraform apply
```

#### Configuration (terraform.tfvars)

```hcl
# AWS region for your S3 bucket
aws_region = "ap-southeast-1"

# Globally unique bucket name (lowercase, no spaces)
bucket_name = "your-city-gov-website"

# Path to built files (relative to terraform directory)
dist_folder_path = "../dist"

# Optional: Custom tags
tags = {
  Project     = "BetterLocalGov"
  Environment = "production"
  LGU         = "Your City Name"
  ManagedBy   = "Terraform"
}
```

#### Updating Your Site

After making changes:

```bash
# 1. Rebuild the application
npm run build

# 2. Apply Terraform changes (from terraform directory)
cd terraform
terraform apply
```

Terraform will automatically detect changed files and update only what's necessary.

#### What Gets Created

- **S3 Bucket**: Public bucket configured for static website hosting
- **Website Configuration**: Index and error documents configured
- **Public Access Policy**: Allows public read access to website files
- **File Upload**: All dist/ contents uploaded with correct MIME types

#### Terraform Outputs

After deployment, you'll receive:

- **website_url**: Your public S3 website URL
- **bucket_name**: S3 bucket identifier
- **bucket_arn**: AWS bucket ARN
- **files_uploaded**: Number of files deployed

#### Cost Considerations

- **S3 Storage**: ~$0.023 per GB/month
- **Data Transfer**: First 100 GB/month free (AWS Free Tier)
- **Requests**: Minimal cost for typical traffic
- **Total**: Usually < $5/month for small sites

#### Adding CloudFront CDN (Optional)

For HTTPS and better performance, add CloudFront to your Terraform configuration:

```hcl
# Add to main.tf
resource "aws_cloudfront_distribution" "website" {
  origin {
    domain_name = aws_s3_bucket_website_configuration.website.website_endpoint
    origin_id   = "S3-Website"

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "http-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  enabled             = true
  default_root_object = "index.html"

  default_cache_behavior {
    target_origin_id       = "S3-Website"
    viewer_protocol_policy = "redirect-to-https"

    allowed_methods = ["GET", "HEAD", "OPTIONS"]
    cached_methods  = ["GET", "HEAD"]

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}
```

#### Cleaning Up Resources

To remove all AWS resources:

```bash
cd terraform
terraform destroy
```

**Note**: See [terraform/README.md](terraform/README.md) for detailed documentation.

## 🔧 Environment-Specific Configurations

### Development Environment

```env
# .env.local
VITE_GOVERNMENT_NAME=Your City (Development)
VITE_WEBSITE_URL=http://localhost:5173
VITE_CONTACT_EMAIL=dev@your-city.gov.ph
```

### Staging Environment

```env
# .env.staging
VITE_GOVERNMENT_NAME=Your City (Staging)
VITE_WEBSITE_URL=https://staging.your-city.gov.ph
VITE_CONTACT_EMAIL=staging@your-city.gov.ph
```

### Production Environment

```env
# .env.production
VITE_GOVERNMENT_NAME=Your City
VITE_WEBSITE_URL=https://your-city.gov.ph
VITE_CONTACT_EMAIL=info@your-city.gov.ph
```

## 🛡️ Security Considerations

### Environment Variables

- **Never commit** `.env.local` files
- **Use strong, unique** values for production
- **Rotate secrets** regularly
- **Limit access** to environment variables

### HTTPS and SSL

- **Always use HTTPS** in production
- **Configure HSTS** headers
- **Use secure cookies** if applicable
- **Regular security audits**

### Content Security

- **Validate all user inputs**
- **Sanitize content** before display
- **Use Content Security Policy** headers
- **Regular security updates**

## 📈 Performance Optimization

### Build Optimization

```bash
# Analyze bundle size
npm run build -- --analyze

# Optimize images
# Use WebP format when possible
# Compress images before upload
```

### CDN Configuration

- **Enable CDN** for static assets
- **Configure caching** headers
- **Use image optimization**
- **Enable compression**

### Monitoring

- **Set up uptime monitoring**
- **Monitor performance metrics**
- **Track error rates**
- **Regular performance audits**

## 🔄 Continuous Deployment

### GitHub Actions Workflow

```yaml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run lint
      - run: npm run build

  deploy:
    if: github.ref == 'refs/heads/main'
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run build
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.ORG_ID }}
          vercel-project-id: ${{ secrets.PROJECT_ID }}
```

## 🚨 Troubleshooting

### Common Issues

#### Build Failures

```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm run build
```

#### Environment Variables Not Loading

- Check variable names (must start with `VITE_`)
- Verify values in deployment platform
- Restart deployment after changes

#### Routing Issues

- Configure redirects for SPA routing
- Check base URL configuration
- Verify all routes are accessible

#### Performance Issues

- Optimize images and assets
- Enable compression
- Use CDN for static files
- Monitor bundle size

### Getting Help

1. **Check deployment logs** in your platform dashboard
2. **Test locally** with production build: `npm run preview`
3. **Verify environment variables** are set correctly
4. **Check network connectivity** and DNS settings
5. **Contact support** for your hosting platform

## 📋 Pre-Deployment Checklist

- [ ] All environment variables configured
- [ ] Content reviewed and updated
- [ ] Images optimized and compressed
- [ ] Links tested and working
- [ ] Mobile responsiveness verified
- [ ] Performance optimized
- [ ] Security headers configured
- [ ] Analytics tracking set up
- [ ] Backup strategy in place
- [ ] Monitoring configured

## 🎯 Post-Deployment Tasks

1. **Test all functionality** on the live site
2. **Verify all links** are working
3. **Check mobile responsiveness**
4. **Test form submissions** (if any)
5. **Verify analytics** are tracking
6. **Set up monitoring** and alerts
7. **Create backup** of working configuration
8. **Document deployment** process for team

---

**Remember**: Always test your deployment in a staging environment before going live with production data.

## Shared Hobby quota and outage recovery

BetterMakati owns team-wide monitoring. Use project attribution for BetterMakati and escalate Casa-specific work to its owner. Review the team's rolling 30-day CDN total, expiring daily buckets, one- and seven-day rates, transfer, storage, CPU and other included limits. A quota notice takes precedence over thresholds. At 50% of 1 million requests or sustained/projected traffic above 20,000/day, inspect growth and aging. At 60% or a seven-day forecast reaching 75%, notify the owner and freeze discretionary production checks and builds. At 75% enter incident mode. At 90% urgently record remaining requests, credible exhaustion range and recovery options. Missing daily buckets preclude a dated forecast. Operational targets are under 600,000 requests, 25 GB transfer, 3 GB storage, 10h build CPU and ₱0. Build elapsed time is a different measure. Preserve genuine readership and search access.

During a pause, use one bounded public GET per relevant endpoint per check, keep release candidates in drafts and test locally. Check the team Usage dashboard if authenticated; request dated screenshots of all Hobby metrics and daily CDN buckets if telemetry is unavailable. After all limits are visibly below their allowances, the owner can request manual unpause for team better-makati at https://vercel.com/help with the timestamped usage evidence and the mitigation summary. Verify both public URLs independently and verify the production merge SHA and bounded journeys before declaring restoration. Do not assume the October spike aging out establishes eligibility. Keep tracking sustainable usage after reopening.

For offline recovery, retain the release SHA, lockfile, source assets and generated build outside the hosting account. Restore in a clean directory with Node 22, npm ci and npm run build. Check built metadata, request budgets and the HTML and static assets locally. Keep secrets outside the artifact. A November 26 local candidate generated 403 route-specific HTML pages. A static archive alone cannot restore the nine api/ handlers, including civic inputs, feedback, news and places. Check rewrites, redirects, headers, API parity, language, offline behavior, canonical host and indexing before proposing another host. Cloudflare Pages Free documents 500 builds/month, 20,000 files/site and 25 MiB/asset; Functions have separate Workers quotas (https://developers.cloudflare.com/pages/platform/limits/). A fit on published asset limits establishes only static feasibility. A migration needs a parity test, current terms and owner approval for any account, DNS or public mirror. No host change during a quota pause to bypass the restriction.

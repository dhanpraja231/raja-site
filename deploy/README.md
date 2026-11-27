# Deploying raja.observal.io

The site is one built file, `index.html`, made by `python3 src/build.py`. It's hosted the same way as factoriet.io:
a private S3 bucket behind CloudFront, with DNS in the observal.io Route 53 zone. `deploy/site.yaml` defines it.

This stack has its own bucket, certificate and CloudFront distribution. The only thing it shares with other sites is
the observal.io hosted zone, where it adds the `raja.observal.io` A and AAAA records and one certificate validation record.
The deploy role can write only this bucket and invalidate only this distribution.

## How a deploy happens

`.github/workflows/deploy.yml` runs on every push to `main`:

1. Builds `index.html` from `src/`.
2. Signs in to AWS through GitHub OIDC (no stored AWS keys) as the role from the stack.
3. Uploads `index.html` to the bucket and invalidates CloudFront.

Pull requests only build. The deploy job is skipped until the repository variables below exist.

## One-time setup

1. Stack, in us-east-1 (CloudFront certificates must be there):
   ```sh
   aws cloudformation deploy --region us-east-1 --stack-name raja-site \
     --template-file deploy/site.yaml --capabilities CAPABILITY_IAM \
     --parameter-overrides HostedZoneId=<observal.io zone id>
   ```
2. Repository variables (Settings, Secrets and variables, Actions, Variables), from the stack outputs:
   `AWS_ROLE_ARN`, `SITE_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`. Create a `production` environment.
3. Push to `main`, or run the workflow by hand.

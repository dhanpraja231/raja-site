# opensource.factoriet.io

One static page, `index.html`, with no build step. It is separate from raja.observal.io and
reuses `deploy/site.yaml` (private S3 bucket, CloudFront, certificate, Route 53 records) as its own stack.

## Put it online (one time)

```sh
aws cloudformation deploy --region us-east-1 --stack-name opensource-factoriet-site \
  --template-file deploy/site.yaml --capabilities CAPABILITY_IAM \
  --parameter-overrides DomainName=opensource.factoriet.io HostedZoneId=<factoriet.io zone id>
```

Set these repository variables from the stack outputs: `OPENSOURCE_ROLE_ARN`, `OPENSOURCE_BUCKET`,
`OPENSOURCE_DISTRIBUTION_ID`. After that, `.github/workflows/deploy-opensource.yml` publishes
changes under `opensource/` on each push to `main`.

resource "helm_release" "load_balancer_controller" {
  name       = "aws-load-balancer-controller"
  namespace  = "kube-system"
  repository = "https://aws.github.io/eks-charts"
  chart      = "aws-load-balancer-controller"
  version    = "3.7.1"
  values = [yamlencode({
    clusterName = data.aws_eks_cluster.papers.name
    region      = var.aws_region
    vpcId       = data.aws_ssm_parameter.vpc_id.value
    serviceAccount = {
      create = true
      name   = "aws-load-balancer-controller"
    }
  })]
}

resource "helm_release" "argocd" {
  name             = "argocd"
  namespace        = "argocd"
  create_namespace = true
  cleanup_on_fail  = true
  replace          = true
  repository       = "https://argoproj.github.io/argo-helm"
  chart            = "argo-cd"
  version          = "10.20.2"
  values           = [file("${path.module}/../../argocd/applications/argocd/values.yaml")]

  depends_on = [helm_release.load_balancer_controller]
}

resource "helm_release" "velero" {
  name             = "velero"
  namespace        = "velero"
  create_namespace = true
  cleanup_on_fail  = true
  replace          = true
  repository       = "https://vmware-tanzu.github.io/helm-charts"
  chart            = "velero"
  version          = "12.2.1"
  values = [
    file("${path.module}/../../argocd/applications/velero/values.yaml"),
    yamlencode({
      configuration = {
        backupStorageLocation = [{
          name     = "default"
          provider = "aws"
          bucket   = data.aws_ssm_parameter.velero_bucket.value
          config   = { region = var.aws_region }
        }]
      }
    })
  ]

  depends_on = [helm_release.load_balancer_controller]
}

resource "kubectl_manifest" "root_application" {
  yaml_body = file("${path.module}/../../argocd/root-app.yaml")

  lifecycle {
    ignore_changes = all
  }
  depends_on = [helm_release.argocd, helm_release.velero]
}

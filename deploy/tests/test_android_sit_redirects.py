import copy
import importlib.util
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location('android_redirects',Path(__file__).parents[1]/'configure-android-sit-redirects.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class AndroidSitRedirectsTest(unittest.TestCase):
 def connection(self):
  client=dict(id='ui',clientId='arena-ui',protocol='openid-connect',publicClient=True,
              standardFlowEnabled=True,directAccessGrantsEnabled=False,
              redirectUris=['https://sit.arenaops.in/login/callback'],webOrigins=['https://sit.arenaops.in'],
              attributes={'post.logout.redirect.uris':'https://sit.arenaops.in/','pkce.code.challenge.method':'S256','keep':'yes'})
  calls=[]
  def request(path,method='GET',data=None):
   self.assertTrue(path.startswith('/admin/realms/arena-sit/clients'))
   calls.append((path,method,copy.deepcopy(data)))
   if method=='PUT':client.clear();client.update(copy.deepcopy(data));return None
   if '?' in path:return [copy.deepcopy(client)]
   return copy.deepcopy(client)
  return request,client,calls
 def test_dry_run_does_not_write(self):
  request,client,calls=self.connection();result=module.configure(request)
  self.assertTrue(result['changed']);self.assertFalse(result['applied'])
  self.assertNotIn(module.CALLBACK,client['redirectUris']);self.assertTrue(all(c[1]=='GET' for c in calls))
 def test_exact_additions_preserve_all_other_configuration(self):
  request,client,calls=self.connection();before=copy.deepcopy(client)
  result=module.configure(request,apply=True);self.assertTrue(result['applied'])
  self.assertEqual(client['redirectUris'],before['redirectUris']+[module.CALLBACK])
  self.assertEqual(client['attributes']['post.logout.redirect.uris'],'https://sit.arenaops.in/##'+module.LOGOUT)
  after=copy.deepcopy(client);after['redirectUris']=before['redirectUris'];after['attributes']['post.logout.redirect.uris']=before['attributes']['post.logout.redirect.uris']
  self.assertEqual(after,before);self.assertEqual(len([c for c in calls if c[1]=='PUT']),1)
 def test_repeated_apply_is_idempotent(self):
  request,client,calls=self.connection();module.configure(request,apply=True);result=module.configure(request,apply=True)
  self.assertFalse(result['changed']);self.assertEqual(len([c for c in calls if c[1]=='PUT']),1)
 def test_preserves_multiple_logout_entries_and_plus(self):
  request,client,calls=self.connection();client['attributes']['post.logout.redirect.uris']='+##https://sit.arenaops.in/'
  module.configure(request,apply=True)
  self.assertEqual(client['attributes']['post.logout.redirect.uris'],'+##https://sit.arenaops.in/##'+module.LOGOUT)
 def test_wrong_client_is_rejected(self):
  request,client,calls=self.connection();client['clientId']='arena-bff'
  with self.assertRaises(RuntimeError):module.configure(request,apply=True)
  self.assertTrue(all(c[1]=='GET' for c in calls))

if __name__=='__main__':unittest.main()
